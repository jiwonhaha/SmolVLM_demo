"""Access gate for the public tunnel. Keep the key out of HTTP URLs and logs."""
import os
import secrets

from starlette.requests import Request
from starlette.responses import HTMLResponse, PlainTextResponse, Response

from app import app as camera

KEY = os.environ["CAMERA_LINK_KEY"].encode("ascii")
COOKIE = "__Host-camera"
if len(KEY) < 32:
    raise RuntimeError("HTTPS 실행기로 비공개 링크를 생성해 주세요.")

CONNECT = """<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>카메라 접속</title>
<p id="message">카메라 화면을 열고 있어요…</p><script>
(async () => {
  const key = location.hash.slice(1);
  history.replaceState(null, '', '/open');
  try {
    if (key) {
      const r = await fetch('/open', {method:'POST', body:key});
      if (!r.ok) throw Error();
    } else if (!(await fetch('/static/live.html')).ok) throw Error();
    location.replace('/static/live.html');
  } catch { document.querySelector('#message').textContent = 'Mac 터미널에 표시된 비공개 링크 전체를 열어 주세요.'; }
})();</script></html>"""


async def app(scope, receive, send):
    if scope["type"] == "lifespan":
        return await camera(scope, receive, send)
    request = Request(scope, receive)
    path = request.url.path
    if path == "/open" and request.method == "GET":
        response = HTMLResponse(CONNECT)
    elif path == "/open" and request.method == "POST":
        data = bytearray()
        async for chunk in request.stream():
            if len(data) + len(chunk) > len(KEY):
                break
            data.extend(chunk)
        else:
            if secrets.compare_digest(data, KEY):
                response = Response(status_code=204)
                response.set_cookie(COOKIE, KEY.decode(), secure=True, httponly=True, samesite="strict")
                response.headers["Cache-Control"] = "no-store"
                return await response(scope, receive, send)
        response = PlainTextResponse("유효하지 않은 카메라 링크입니다.", status_code=403)
    elif secrets.compare_digest(request.cookies.get(COOKIE, "").encode(), KEY):
        return await camera(scope, receive, send)
    else:
        response = PlainTextResponse("Mac 터미널에 표시된 비공개 링크로 접속해 주세요.", status_code=403)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return await response(scope, receive, send)
