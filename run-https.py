"""Start the camera on loopback, then expose only its access-controlled entry point."""
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parent)
client = shutil.which("cloudflared")
if not client:
    sys.exit("먼저 터널 프로그램을 설치하세요: brew install cloudflared")
key = secrets.token_urlsafe(32)
env = {**os.environ, "HF_HOME": os.environ.get("HF_HOME", str(Path(".cache/huggingface").resolve())),
       "CAMERA_LINK_KEY": key}
processes = []


def stop(*_):
    raise KeyboardInterrupt


signal.signal(signal.SIGTERM, stop)
try:
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen()
        port = listener.getsockname()[1]
        server = subprocess.Popen([sys.executable, "-m", "uvicorn", "tunnel_app:app", "--fd",
                                   str(listener.fileno()), "--no-access-log"],
                                  env=env, pass_fds=(listener.fileno(),))
        processes.append(server)
    tunnel = subprocess.Popen([client, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"],
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    processes.append(tunnel)
    for line in tunnel.stdout:
        match = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com\b", line)
        if match:
            print(f"비공개 카메라 링크: {match[0]}/open#{key}", flush=True)
        else:
            print(line.rstrip(), flush=True)
        if server.poll() is not None:
            sys.exit("카메라 서버가 종료됐습니다.")
    sys.exit(tunnel.wait())
except KeyboardInterrupt:
    pass
finally:
    for process in reversed(processes):
        if process.poll() is None:
            process.terminate()
        try:
            process.wait(5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
