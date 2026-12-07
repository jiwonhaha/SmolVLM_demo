'use strict';
const messages = {
  presenceTitle: ["접속자", "Who’s here"],
  visitorProfile: ["내 닉네임", "My nickname"],
  displayName: ["자동으로 정해진 닉네임을 바꿀 수 있어요.", "Your nickname is assigned automatically. You can change it here."],
  guestName: ["게스트", "Guest"],
  applyName: ["적용", "Apply"],
  presenceHint: ["최근 24시간 동안 방문한 브라우저와 마지막 접속 시작 시각입니다.", "Browsers seen in the past 24 hours, with their latest join time."],
  onlineNow: ["접속 중", "Online"],
  offline: ["오프라인", "Offline"],
  emptyRoster: ["아직 접속자가 없습니다.", "No visitors in the past 24 hours."],
  presenceError: ["접속자 목록을 불러올 수 없어요. 다시 연결 중입니다.", "Visitor list unavailable. Reconnecting…"],
  renameError: ["이름을 저장하지 못했어요. 다시 적용해 주세요.", "Couldn’t save your name. Try Apply again."],
  photoIntro: ["예시 사진에 대해 물어보거나 내 사진으로 바꿔 보세요.", "Ask about the sample photo, or choose one of your own."],
  liveIntro: ["카메라에 보이는 장면을 실시간 자막으로 읽어 보세요.", "Point your camera at a scene to read or hear a live description."],
  sampleLabel: ["예시 사진", "Sample photo"],
  sampleAlt: ["주황색 우주복을 입은 우주비행사 아일린 콜린스", "Astronaut Eileen Collins wearing an orange flight suit"],
  sampleExample: ["우주복은 무슨 색인가요?", "What color is the astronaut’s suit?"],
  describePhoto: ["장면을 설명해 주세요", "Describe the scene"],
  backgroundQuestion: ["배경에 뭐가 있나요?", "What’s in the background?"],
  cameraSettings: ["카메라 설정", "Camera settings"],
  photoTitle: ["카메라로 물어보기", "Camera Q&A"],
  liveTitle: ["실시간 영상 · 카메라로 물어보기", "Live camera · Camera Q&A"],
  live: ["실시간 영상", "Live camera"],
  photo: ["사진으로 질문", "Photo Q&A"],
  modes: ["촬영 모드", "Camera modes"],
  selectedPhoto: ["선택한 사진", "Selected photo"],
  preview: ["질문에 사용할 사진", "Photo for your question"],
  photoHint: ["사진을 찍고 궁금한 점을 물어보세요.", "Take a photo and ask about it."],
  choosePhoto: ["사진 선택", "Choose photo"],
  takePhoto: ["사진 찍기", "Take photo"],
  capture: ["촬영", "Capture"],
  cancel: ["취소", "Cancel"],
  noWebcam: ["웹캠을 찾을 수 없어요. 카메라를 연결하거나 사진을 선택해 주세요.", "No webcam found. Connect a camera or choose a photo."],
  retrySave: ["저장 다시 시도", "Retry save"],
  question: ["궁금한 점", "Your question"],
  example: ["책상 위에 뭐가 있나요?", "What’s on the desk?"],
  ask: ["질문하기", "Ask"],
  answers: ["질문과 답변", "Questions and answers"],
  liveCamera: ["실시간 카메라", "Live camera"],
  cameraView: ["실시간 카메라 화면", "Camera preview"],
  captionHint: ["카메라를 켜면 여기에 자막이 표시돼요.", "Your live captions will appear here."],
  fullscreen: ["전체 화면", "Full screen"],
  exitFullscreen: ["전체 화면 닫기", "Exit full screen"],
  flip: ["카메라 전환", "Switch camera"],
  stop: ["중지", "Stop"],
  snapshot: ["현재 장면을 서버 Mac에 저장", "Save frame to Mac"],
  voice: ["장면 설명을 소리 내어 읽기", "Read descriptions aloud"],
  record: ["동영상도 녹화하기", "Record video"],
  start: ["카메라 켜기", "Start camera"],
  download: ["녹화한 영상 내려받기", "Download recording"],
  setup: ["호스트가 보낸 HTTPS 초대 링크를 열어 카메라를 사용하세요.", "Open the host’s HTTPS invite in a browser with camera access."],
  stopped: ["카메라를 껐어요.", "Camera stopped."],
  recordError: ["녹화가 중단됐어요. 카메라를 다시 켜 주세요.", "Recording stopped unexpectedly. Start the camera again."],
  recordingLive: ["녹화 중 · 실시간 설명", "Recording · Live captions"],
  liveStatus: ["실시간 설명 중", "Live captions on"],
  captionError: ["장면 설명을 가져오지 못했어요. 다시 연결하고 있어요…", "Couldn’t load the description. Reconnecting…"],
  disconnected: ["카메라 연결이 끊겼어요.", "Camera disconnected."],
  switching: ["카메라를 전환하고 있어요…", "Switching cameras…"],
  waiting: ["새 장면을 기다리고 있어요…", "Waiting for the next scene…"],
  recording: ["녹화 중", "Recording"],
  restored: ["전환할 수 없어 이전 카메라로 돌아왔어요.", "Couldn’t switch. The previous camera is back on."],
  restart: ["카메라를 다시 켜 주세요.", "Please start the camera again."],
  firstFrame: ["첫 화면을 기다리고 있어요…", "Waiting for the first frame…"],
  opening: ["카메라를 여는 중이에요…", "Opening the camera…"],
  starting: ["카메라를 켤게요.", "Starting the camera."],
  recordingFirst: ["녹화 중 · 첫 장면을 살펴보고 있어요…", "Recording · Looking at the first scene…"],
  firstScene: ["첫 장면을 살펴보고 있어요…", "Looking at the first scene…"],
  permission: ["카메라 사용 권한을 허용한 뒤 다시 시도해 주세요.", "Allow camera access and try again."],
  cameraError: ["카메라를 시작할 수 없어요. 연결 상태를 확인해 주세요.", "Couldn’t start the camera. Check the connection and try again."],
  photoError: ["사진을 열 수 없어요. 다시 찍거나 JPEG 파일을 선택해 주세요.", "Couldn’t open the photo. Take another one or choose a JPEG."],
  thinking: ["사진을 살펴보고 있어요. 첫 답변은 조금 더 걸릴 수 있어요.", "Looking at your photo. The first answer may take a little longer."],
  followUp: ["이 사진에 대해 더 물어보세요.", "Ask another question about this photo."],
  answered: ["답변이 도착했어요.", "Your answer is ready."],
  connectionError: ["서버에 연결할 수 없어요. 연결 상태를 확인해 주세요.", "Couldn’t reach the server. Check your connection."],
  saving: ["저장 중…", "Saving…"],
  saveError: ["저장 여부를 확인할 수 없어요. 다시 시도해 주세요.", "Couldn’t confirm the save. Please try again."],
  tooLarge: ["사진이 너무 커요. 더 작은 사진을 선택해 주세요.", "Choose a smaller photo."],
  invalidQuestion: ["열 수 있는 사진을 선택하고 질문을 입력해 주세요.", "Choose a valid photo and enter a question."],
  serverBusy: ["다른 질문에 답변 중이에요. 잠시 후 다시 시도해 주세요.", "The server is answering another question. Try again shortly."],
  inferenceError: ["답변을 만들지 못했어요. 서버 Mac의 터미널을 확인해 주세요.", "Couldn’t generate an answer. Check the terminal on the Mac."],
};
const languageMenu = document.getElementById('language');
let language = 'ko';
try { if (localStorage.getItem('camera-language') === 'en') language = 'en'; } catch {}

function translate(key) {
  return messages[key][language === 'en' ? 1 : 0];
}
function setMessage(element, key) {
  element.dataset.i18n = key;
  element.textContent = translate(key);
}
function applyLanguage() {
  document.documentElement.lang = language;
  languageMenu.value = language;
  document.querySelectorAll('[data-i18n]').forEach(el => setMessage(el, el.dataset.i18n));
  for (const attr of ['placeholder', 'aria-label', 'alt']) {
    document.querySelectorAll('[data-' + attr + ']').forEach(el => {
      el.setAttribute(attr, translate(el.getAttribute('data-' + attr)));
    });
  }
}
languageMenu.onchange = () => {
  language = languageMenu.value;
  try { localStorage.setItem('camera-language', language); } catch {}
  applyLanguage();
  document.dispatchEvent(new Event('camera-language-change'));
};
applyLanguage();
