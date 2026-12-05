"""Local translation for SmolVLM's English visual reasoning."""
import re
from functools import lru_cache
from pathlib import Path

import ctranslate2
import sentencepiece
from huggingface_hub import snapshot_download

MODEL_ID = "JustFrederik/nllb-200-distilled-600M-ct2-int8"
KOREAN = "kor_Hang"
ENGLISH = "eng_Latn"


@lru_cache(maxsize=1)
def load_translator():
    path = Path(snapshot_download(MODEL_ID, allow_patterns=[
        "model.bin", "config.json", "shared_vocabulary.txt", "sentencepiece.bpe.model",
    ]))
    tokenizer = sentencepiece.SentencePieceProcessor(model_file=str(path / "sentencepiece.bpe.model"))
    translator = ctranslate2.Translator(str(path), device="cpu", compute_type="int8", intra_threads=4)
    return tokenizer, translator


def translate(text, source, target):
    tokenizer, translator = load_translator()
    tokens = [source, *tokenizer.encode(text, out_type=str), "</s>"]
    result = translator.translate_batch([tokens], target_prefix=[[target]], beam_size=3,
                                        max_decoding_length=384)[0].hypotheses[0]
    return tokenizer.decode([word for word in result if word != target]).strip()


def english(text):
    return translate(text, KOREAN, ENGLISH) if re.search(r"[가-힣ㄱ-ㅎㅏ-ㅣ]", text) else text


def korean(text):
    return translate(text, ENGLISH, KOREAN) if re.search(r"[A-Za-z]", text) else text
