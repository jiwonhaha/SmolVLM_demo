"""Read-only visitor dashboard served separately from the camera and its tunnel."""
from pathlib import Path

import uvicorn
from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from presence import recent_visitors

ROOT = Path(__file__).resolve().parent
HEADERS = {"Cache-Control": "no-store", "X-Frame-Options": "DENY",
           "Cross-Origin-Resource-Policy": "same-origin"}
dashboard = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
dashboard.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])


@dashboard.get("/")
def home():
    return FileResponse(ROOT / "host/index.html", headers=HEADERS)


@dashboard.get("/visitors")
def visitors():
    return JSONResponse({"members": recent_visitors()}, headers=HEADERS)


@dashboard.get("/dashboard.js")
def javascript():
    return FileResponse(ROOT / "host/dashboard.js", media_type="application/javascript")


@dashboard.get("/language.js")
def language():
    return FileResponse(ROOT / "static/language.js", media_type="application/javascript")


@dashboard.get("/style.css")
def stylesheet():
    return FileResponse(ROOT / "static/style.css", media_type="text/css")


if __name__ == "__main__":
    uvicorn.run(dashboard, host="127.0.0.1", port=8001, proxy_headers=False)
