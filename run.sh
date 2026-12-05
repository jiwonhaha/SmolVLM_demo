#!/bin/sh
set -eu
cd "$(dirname "$0")"
export HF_HOME="${HF_HOME:-$PWD/.cache/huggingface}"
port="${PORT:-8000}"
address="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
if [ -n "$address" ]; then
    echo "휴대폰에서 열 주소: http://$address:$port"
fi
exec .venv/bin/python -m uvicorn app:app --host 0.0.0.0 --port "$port"
