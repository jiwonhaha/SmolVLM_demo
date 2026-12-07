# Camera QA · 카메라로 물어보기

Ask questions about a phone photo or get live captions from the camera. An Apple Silicon Mac runs Qwen3-VL locally. The phone needs only a browser. Both modes support English and Korean.

![Camera QA showing the NASA sample portrait beside the question form](docs/photo-qa.webp)

## Live session overview

Each guest opens the invite on their own phone and gets captions for their own camera. The phone sends individual frames through Cloudflare to the host Mac. Qwen3-VL describes each frame in one sentence, and the Mac translates the caption when the guest selects **한국어**.

![Live camera showing a caption beneath astronaut Eileen Collins, with controls to save the frame, read the caption aloud, or record video](docs/live-session.webp)

This example uses the NASA sample portrait as a virtual camera. The caption below the frame came from SmolVLM during the session.

1. **Host a session.** After the [Mac setup](#run-on-an-apple-silicon-mac), run `caffeinate -i .venv/bin/python run-https.py` from the repository root. Send guests the full HTTPS link printed in Terminal, including everything after `#`. Anyone with that link can join.
2. **Join from a phone.** Open the link, choose **한국어** or **English**, tap **Start camera**, and allow camera access. Keep the page visible to continue receiving captions. To ask your own question about a still image, choose **Photo Q&A**. You can type in Korean with either language selected. The Mac translates the question into English for Qwen3-VL and returns the answer in your selected language.
3. **Save a moment.** The Mac processes automatic caption frames in memory. Tap **Save frame to Mac** to keep a JPEG in the host’s `saved-photos/` folder. For a silent video on your phone, enable **Record video** before starting the camera, then tap **Stop** and **Download recording**.
4. **End the session.** **Stop** turns off that guest’s camera. To close the invite for everyone, the host presses **Ctrl+C** in the launcher terminal. Keep the Mac awake and online until then. The next launch prints a new invite.

## Model credits and references

Camera QA uses **Qwen3-VL-8B-Instruct** for photo questions and live captions. The default checkpoint is the MLX Community’s 4-bit conversion for Apple Silicon. [Original model card](https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct) · [4-bit MLX checkpoint](https://huggingface.co/mlx-community/Qwen3-VL-8B-Instruct-4bit)

The photo page opens with a public-domain NASA portrait of astronaut Eileen Collins, distributed by scikit-image. You can ask about this sample before taking a photo. [Image credit and provenance](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut)

## Run on an Apple Silicon Mac

From the repository root, use an arm64 build of Python 3.11 on an MLX-compatible version of macOS.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Choose one launcher from the repository root.

| Where you want to use Camera QA | Run on the Mac | What to open |
| --- | --- | --- |
| On the Mac, or for photo questions on the same Wi-Fi | `./run.sh` | Open `http://localhost:8000` on the Mac or the printed Wi-Fi address on your phone. |
| Live camera on the same Wi-Fi | `./run-live.sh` | Install and trust the printed CA certificate on the phone, then open the printed HTTPS address. |
| Live camera from another network | `.venv/bin/python run-https.py` | Install `cloudflared` first with `brew install cloudflared`. Share the full printed HTTPS link, including the part after `#`. |

On **Photo Q&A**, ask about the sample or tap **Choose photo** to open your device’s image picker. On supported phones you can also take a new photo there. On a computer, select **Take photo**, allow webcam access, then select **Capture**. For continuous captions, open **Live camera** and allow camera access. The Mac downloads the vision model on the first question and the translation model on the first translation. Both use `.cache/huggingface/` by default.

### Stop the servers

Press **Ctrl+C** in the terminal running the camera launcher. For `run-https.py`, this stops both the camera server and its public tunnel. Starting it again creates a new share link. If you also started the private visitor dashboard, press **Ctrl+C** in its terminal to stop it.

## How it works

| Component | Implementation |
| --- | --- |
| Photo questions | `static/app.js` resizes the selected image to at most 1280 pixels on its longest side, saves it once through the photo API, and sends the JPEG with each question. The browser includes up to three previous exchanges about that photo and clears them when the photo changes. |
| Live captions | `static/live.js` captures a JPEG frame up to 768 pixels on its longest side and asks for a one-sentence description. After a successful response, it waits 1.5 seconds before sampling again. Optional speech and video recording run in the browser. |
| Inference | `app.py` validates the request, builds a single-image prompt, and generates up to 160 tokens with `mlx-community/Qwen3-VL-8B-Instruct-4bit`. The model loads on first use. A single worker handles inference, and overlapping questions receive HTTP 429. |
| Translation | `translation.py` uses NLLB-200 Distilled 600M through CTranslate2 on the Mac CPU. It translates Korean questions and history into English before inference, then translates the answer when the selected output language is Korean. |

### Who’s here

On the server Mac, run the following from the repository root, alongside the camera server:

```sh
.venv/bin/python host_dashboard.py
```

Open the dashboard on the server Mac to see online visitors, recent visitors, and their latest join times. Only this Mac can access the list. [Local visitor dashboard](http://127.0.0.1:8001/)

Each browser automatically gets a nickname such as **Amber Otter 7B2F**. Refreshing the page keeps the same nickname. Visitors can change it under **My nickname** (내 닉네임), or clear the field and select **Apply** to restore the generated name. A different browser profile or a new tunnel address counts as a separate visitor.

A visible tab checks in every 15 seconds. After 60 seconds without a check-in, the visitor appears offline. The local and tunnel servers on the same Mac share the SQLite database in `.cache/presence.sqlite3`. Each check-in removes entries last seen at least 24 hours ago.

### HTTP API

| Endpoint | Request | Result |
| --- | --- | --- |
| `POST /api/ask` | JSON with `image` (base64 JPEG without a data URL prefix), `question`, optional `language` (`ko` by default or `en`), and optional `history` (up to three objects with `question` and `answer`). | Returns `{"answer": "..."}`. The frame is used in memory. |
| `POST /api/photos` | Raw JPEG bytes with `Content-Type: image/jpeg`. | Returns HTTP 201 and `{"saved": true}`. The server re-encodes the image and names it by its SHA-256 hash under `saved-photos/`, so retries reuse the same file. |

Both endpoints accept request bodies up to 4 MiB and JPEGs up to 1600 pixels on the longest side. For `/api/ask`, the body limit includes the base64 encoding and JSON.

## 한국어 사용 안내

휴대폰으로 사진을 찍고 질문하거나, 카메라에 보이는 장면을 자막과 음성으로 확인할 수 있습니다. 화면 상단에서 **한국어** 또는 **English**를 선택하면 메뉴, 새 답변, 실시간 자막과 음성에 적용됩니다. 같은 브라우저에서는 다음에 접속해도 선택한 언어를 기억합니다. Mac에서 Qwen3-VL로 사진을 분석하고 한국어 번역에는 NLLB를 사용합니다.

## 휴대폰에서 시작하기

호스트가 Mac의 프로젝트 폴더에서 아래 명령을 실행한 뒤, 터미널에 표시된 **비공개 카메라 링크 전체**를 참가자에게 보냅니다. `#` 뒤의 문자열까지 복사하세요.

```sh
caffeinate -i .venv/bin/python run-https.py
```

터널 프로그램이 없다면 먼저 `brew install cloudflared`를 실행하세요. 링크를 아는 사람은 다른 네트워크에서도 접속할 수 있습니다. 영상에서 추출한 장면과 답변은 Cloudflare를 거치며, 이미지 분석과 번역은 Mac에서 실행됩니다. 터미널에서 Ctrl+C를 누르면 서버와 링크가 종료됩니다. 다시 실행하면 새 링크가 생깁니다.

## 실시간 영상

참가자는 각자 휴대폰에서 초대 링크를 열고 **카메라 켜기**를 누릅니다. 카메라 접근을 허용하면 자기 화면에 보이는 장면을 한 문장씩 읽을 수 있습니다. **한국어**를 선택하면 Mac이 장면 설명을 한국어로 번역합니다. 특정 사진에 대해 직접 묻고 싶을 때는 **사진으로 질문**을 여세요. 어느 언어를 선택했든 한국어 질문은 영어로 번역해 모델에 전달하고, 답변은 선택한 언어로 보여 줍니다.

### 내 Mac에서 접속자 확인하기

서버 Mac에서 터미널을 하나 더 열고 프로젝트 폴더에서 `.venv/bin/python host_dashboard.py`를 실행하세요. 접속자 목록은 이 Mac에서만 볼 수 있습니다. [접속자 대시보드 열기](http://127.0.0.1:8001/)

처음 접속한 브라우저에는 **Amber Otter 7B2F** 같은 닉네임이 자동으로 붙습니다. 방문자는 **내 닉네임**에서 이름을 바꿀 수 있습니다. 최근 24시간 동안 접속한 브라우저가 목록에 표시되며, 1분 동안 접속 신호가 없으면 오프라인으로 바뀝니다.

카메라 서버와 대시보드를 모두 종료하려면 각각의 터미널에서 **Ctrl+C**를 누르세요.

### 카메라 사용하기

**카메라 켜기**를 누르고 카메라 사용을 허용하세요. 앱이 한 장면을 설명하면 1.5초 뒤에 다음 장면을 가져옵니다. **장면 설명을 소리 내어 읽기**를 켜면 선택한 언어로 자막을 읽습니다. 사용할 수 있는 음성은 기기 설정에 따라 다릅니다.

촬영 중 **전체 화면**을 누르면 영상이 커지고 자막과 촬영 버튼도 함께 표시됩니다. 카메라가 여러 대인 기기에서는 **카메라 전환**으로 앞뒤 카메라를 바꿀 수 있습니다. 녹화 중 전환을 지원하는 브라우저에서는 전환 전후의 영상이 파일 하나에 담깁니다.

**현재 장면을 서버 Mac에 저장**을 누르면 그 순간의 사진을 저장합니다. 동영상 전체가 필요하면 카메라를 켜기 전에 **동영상도 녹화하기**를 선택하세요. 촬영이 끝나면 **중지**를 누른 뒤 **녹화한 영상 내려받기**로 휴대폰에 보관하세요. 녹화 파일에는 소리가 들어가지 않습니다. 화면을 닫거나 다른 앱으로 이동하면 촬영이 중지되므로 짧은 영상을 찍을 때 사용하세요.

## 사진으로 질문

**사진 선택**을 눌러 사진을 고른 뒤 “책상 위에 뭐가 있나요?”처럼 질문하세요. 휴대폰에서는 선택창에서 카메라를 고를 수도 있습니다. 컴퓨터에서는 **사진 찍기**를 누르고 웹캠 접근을 허용한 뒤 **촬영**을 누르세요. 같은 사진에 대해 이어서 물으면 최근 질문과 답변 세 쌍을 참고합니다. 사진을 바꾸면 이전 대화가 지워집니다.

선택한 사진은 크기를 줄여 Mac의 `saved-photos/` 폴더에 JPEG로 저장합니다. 같은 사진을 재전송하면 한 파일만 남습니다. 후속 질문이나 자동 장면 설명은 사진을 추가로 저장하지 않습니다.

## 같은 Wi-Fi에서 사용하기

사진 기능만 쓰려면 `./run.sh`를 실행하고 터미널에 표시된 주소를 휴대폰에서 여세요. Mac에서는 `http://localhost:8000`으로 접속할 수 있습니다. 이 방식은 같은 네트워크에서 주소에 접근할 수 있는 사람이 사용할 수 있습니다. 포트는 `PORT`로 변경할 수 있습니다.

로컬 Wi-Fi에서 실시간 카메라까지 사용하려면 `./run-live.sh`를 실행하세요. 기본 포트는 8443입니다. 터미널에 표시된 공개 인증서 `Camera-Live-CA.cer`를 AirDrop이나 USB로 휴대폰에 옮기세요. iPhone에서는 프로파일을 설치한 뒤 **설정 → 일반 → 정보 → 인증서 신뢰 설정**에서 해당 Camera Live 인증서를 신뢰하도록 설정하세요. Android에서는 설정의 **CA 인증서 설치**를 사용하세요. 같은 Wi-Fi에서 터미널의 HTTPS 주소를 열면 됩니다. Mac의 IP가 바뀌거나 인증서가 만료되면 다시 실행하고 새 인증서를 설치하세요.

## 다른 Apple Silicon Mac에 설치하기

MLX를 지원하는 macOS와 arm64용 Python 3.11이 필요합니다.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
./run.sh
```

첫 사용 시 모델을 `.cache/huggingface/`에 내려받습니다. 필요한 모델이 모두 저장된 뒤에는 `HF_HUB_OFFLINE=1 ./run.sh`로 오프라인에서 사용할 수 있습니다. 번역에는 [NLLB-200 Distilled 600M의 8비트 모델](https://huggingface.co/JustFrederik/nllb-200-distilled-600M-ct2-int8)을 사용합니다. 이 모델의 라이선스는 CC BY-NC 4.0입니다.
