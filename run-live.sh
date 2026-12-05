#!/bin/sh
set -eu
cd "$(dirname "$0")"
export HF_HOME="${HF_HOME:-$PWD/.cache/huggingface}"
port="${LIVE_PORT:-8443}"
address="${LAN_IP:-$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)}"
if [ -z "$address" ]; then
    echo 'LAN_IP에 이 Mac의 Wi-Fi 주소를 지정한 후 다시 실행하세요.' >&2
    exit 1
fi
tls="$(.venv/bin/python live_cert.py "$address")"
echo "휴대폰 인증서: $PWD/$tls/Camera-Live-CA.cer"
echo "실시간 카메라 주소: https://$address:$port/static/live.html"
exec .venv/bin/python -m uvicorn app:app --host 0.0.0.0 --port "$port" --ssl-keyfile "$tls/server.key" --ssl-certfile "$tls/server.pem"
