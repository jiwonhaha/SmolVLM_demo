"""A phone photo, a question, and a local vision-language model."""
import asyncio
import base64
import binascii
import hashlib
import io
import logging
import os
import tempfile
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field, ValidationError

from presence import router as presence_router
from translation import english, korean

STATIC = Path(__file__).parent / "static"
PHOTOS = Path(__file__).resolve().parent / "saved-photos"
MODEL = os.environ.get("SMOLVLM_MODEL", "mlx-community/Qwen3-VL-8B-Instruct-4bit")
MAX_BODY = 4 * 1024 * 1024
app = FastAPI(docs_url=None, redoc_url=None)
app.include_router(presence_router)
app.mount("/static", StaticFiles(directory=STATIC), name="static")
worker = ThreadPoolExecutor(max_workers=1)
busy = asyncio.Lock()


class Turn(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    answer: str = Field(max_length=4000)


class Question(BaseModel):
    image: str
    question: str = Field(min_length=1, max_length=500)
    language: Literal["ko", "en"] = "ko"
    history: list[Turn] = Field(default_factory=list, max_length=3)


@app.get("/")
def home():
    return FileResponse(STATIC / "index.html")


@lru_cache(maxsize=1)
def load_model():
    from mlx_vlm import load
    from mlx_vlm.utils import load_config

    model, processor = load(MODEL)
    return model, processor, load_config(MODEL)


def answer(photo, query):
    from mlx_vlm import generate
    from mlx_vlm.prompt_utils import apply_chat_template

    model, processor, config = load_model()
    context = "\n".join(f"Question: {english(t.question)}\nAnswer: {english(t.answer)}" for t in query.history)
    prompt = english(query.question.strip())
    if context:
        prompt = f"Earlier questions about this photo:\n{context}\nCurrent question: {prompt}"
    prompt = ("Answer the question concisely using visible details. "
              "If the image does not establish the answer, say so.\n" + prompt)
    formatted = apply_chat_template(processor, config, prompt, num_images=1)
    result = generate(model, processor, formatted, image=[photo], max_tokens=160, verbose=False)
    reply = result.text.strip()
    return korean(reply) if query.language == "ko" else reply


async def read_body(request):
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY:
            raise HTTPException(413, "사진이 너무 커요. 더 작은 사진을 선택해 주세요.")
        body.extend(chunk)
    return body


def decode_photo(raw):
    with Image.open(io.BytesIO(raw), formats=["JPEG"]) as image:
        if max(image.size) > 1600:
            raise ValueError("oversized image")
        return image.convert("RGB")


def store_photo(raw):
    try:
        image = decode_photo(raw)
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "열 수 있는 JPEG 사진을 선택해 주세요.")
    encoded = io.BytesIO()
    image.save(encoded, format="JPEG", quality=90)
    jpeg = encoded.getvalue()
    name = hashlib.sha256(jpeg).hexdigest() + ".jpg"
    PHOTOS.mkdir(mode=0o700, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=PHOTOS) as pending:
        pending.write(jpeg)
        pending.flush()
        try:
            os.link(pending.name, PHOTOS / name)
        except FileExistsError:
            pass  # A retry of the same photo is already on disk.


@app.post("/api/photos", status_code=201)
async def save_photo(request: Request):
    if request.headers.get("content-type") != "image/jpeg":
        raise HTTPException(415, "JPEG 사진을 보내 주세요.")
    raw = await read_body(request)
    try:
        await run_in_threadpool(store_photo, raw)
    except OSError:
        logging.exception("Photo storage failed")
        raise HTTPException(507, "서버 Mac에 사진을 저장하지 못했어요.")
    return {"saved": True}


@app.post("/api/ask")
async def ask(request: Request):
    if request.headers.get("content-type", "").split(";")[0] != "application/json":
        raise HTTPException(415, "사진과 질문을 JSON 형식으로 보내 주세요.")
    body = await read_body(request)
    try:
        query = Question.model_validate_json(body)
        if not query.question.strip():
            raise ValueError("empty question")
        raw = base64.b64decode(query.image, validate=True)
        photo = decode_photo(raw)
    except (ValidationError, ValueError, binascii.Error, OSError, UnidentifiedImageError, Image.DecompressionBombError):
        raise HTTPException(422, "열 수 있는 사진을 선택하고 질문을 입력해 주세요.")
    if busy.locked():
        raise HTTPException(429, "다른 질문에 답변 중이에요. 잠시 후 다시 시도해 주세요.")
    async with busy:
        try:
            reply = await asyncio.get_running_loop().run_in_executor(worker, answer, photo, query)
            if not reply:
                raise ValueError("empty model response")
        except Exception:
            logging.exception("Local inference failed")
            raise HTTPException(503, "답변을 만들지 못했어요. 서버 Mac의 터미널을 확인해 주세요.")
    return {"answer": reply}
