const el = id => document.getElementById(id);
const photoFile = el('photo-file');
const question = el('question'), statusLine = el('status');
let photo = '', history = [], busy = false;

function refresh() {
  el('ask').disabled = busy || !question.value.trim();
  photoFile.disabled = busy;
  el('webcam').disabled = busy;
  question.disabled = busy;
  el('retry').disabled = busy;
}
question.oninput = refresh;
for (const suggestion of document.querySelectorAll('.suggestions button')) {
  suggestion.onclick = () => {
    if (busy) return;
    question.value = suggestion.textContent;
    refresh();
    question.focus();
  };
}

function jpegData(image) {
  const width = image.videoWidth || image.naturalWidth;
  const height = image.videoHeight || image.naturalHeight;
  const scale = Math.min(1, 1280 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .84);
}

async function usePhoto(jpeg) {
  photo = jpeg;
  el('preview').src = photo;
  el('preview').dataset.alt = 'preview';
  el('preview').alt = translate('preview');
  setMessage(el('frame-label'), 'selectedPhoto');
  el('photo-credit').hidden = true;
  el('answers').replaceChildren();
  history = [];
  question.value = '';
  question.dataset.placeholder = 'example';
  question.placeholder = translate('example');
  delete statusLine.dataset.i18n;
  statusLine.textContent = '';
  await saveSelected();
}

async function selectPhoto(event) {
  const file = event.currentTarget;
  const selected = file.files[0];
  if (!selected) return;
  busy = true;
  refresh();
  const url = URL.createObjectURL(selected);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    await usePhoto(jpegData(image));
  } catch {
    setMessage(statusLine, 'photoError');
  } finally {
    URL.revokeObjectURL(url);
    file.value = '';
    busy = false;
    refresh();
  }
}
photoFile.onchange = selectPhoto;

const dialog = el('camera-dialog'), video = el('camera-preview'), shutter = el('shutter');
const cameraStatus = el('camera-status');
// Phones and iPads already offer the camera in their native image picker.
const mobilePicker = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
el('webcam').hidden = mobilePicker;
let cameraRequest = null;

function releaseCamera() {
  cameraRequest = null;
  shutter.disabled = true;
  video.srcObject?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
}

function closeCamera() {
  releaseCamera();
  if (dialog.open) dialog.close();
}

el('cancel-camera').onclick = closeCamera;
dialog.addEventListener('close', () => { if (!dialog.open) releaseCamera(); });
window.addEventListener('pagehide', closeCamera);
document.addEventListener('visibilitychange', () => { if (document.hidden) closeCamera(); });

el('webcam').onclick = async () => {
  if (busy || dialog.open) return;
  const request = Symbol();
  cameraRequest = request;
  dialog.showModal();
  setMessage(cameraStatus, 'opening');
  if (!navigator.mediaDevices?.getUserMedia) {
    setMessage(cameraStatus, 'setup');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:false, video:true});
    if (!dialog.open || cameraRequest !== request) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    video.srcObject = stream;
    stream.getVideoTracks()[0].onended = () => {
      if (cameraRequest !== request) return;
      releaseCamera();
      setMessage(cameraStatus, 'disconnected');
    };
    await video.play();
    if (!dialog.open || cameraRequest !== request) return;
    delete cameraStatus.dataset.i18n;
    cameraStatus.textContent = '';
    shutter.disabled = false;
    shutter.focus();
  } catch (error) {
    if (!dialog.open || cameraRequest !== request) return;
    releaseCamera();
    const messages = {NotAllowedError:'permission', NotFoundError:'noWebcam'};
    setMessage(cameraStatus, messages[error.name] || 'cameraError');
  }
};

shutter.onclick = async () => {
  if (busy || shutter.disabled || !video.videoWidth) return;
  busy = true;
  refresh();
  try {
    const jpeg = jpegData(video);
    closeCamera();
    await usePhoto(jpeg);
  } catch {
    closeCamera();
    setMessage(statusLine, 'photoError');
  } finally {
    busy = false;
    refresh();
    el('webcam').focus();
  }
};

async function saveSelected() {
  el('retry').hidden = true;
  try {
    await saveCameraPhoto(photo, el('saved'));
  } catch {
    el('retry').hidden = false;
  }
}
el('retry').onclick = async () => {
  busy = true;
  refresh();
  try { await saveSelected(); } finally { busy = false; refresh(); }
};

el('question').form.onsubmit = async event => {
  event.preventDefault();
  if (busy || !question.value.trim()) return;
  const prompt = question.value.trim();
  const answerLanguage = language;
  busy = true;
  refresh();
  setMessage(statusLine, 'thinking');
  try {
    if (!photo) {
      const sample = el('preview');
      await sample.decode();
      photo = jpegData(sample);
    }
    const response = await fetch('/api/ask', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({image: photo.split(',')[1], question: prompt, history: history.slice(-3), language: answerLanguage})
    });
    if (!response.ok) {
      const errors = {413:'tooLarge', 422:'invalidQuestion', 429:'serverBusy', 503:'inferenceError'};
      setMessage(statusLine, errors[response.status] || 'connectionError');
      return;
    }
    const result = await response.json();
    history.push({question: prompt, answer: result.answer});
    const entry = document.createElement('article');
    const title = document.createElement('h2'), answer = document.createElement('p');
    title.textContent = prompt;
    answer.textContent = result.answer;
    answer.lang = answerLanguage;
    entry.append(title, answer);
    el('answers').prepend(entry);
    question.value = '';
    question.dataset.placeholder = 'followUp';
    question.placeholder = translate('followUp');
    setMessage(statusLine, 'answered');
  } catch {
    setMessage(statusLine, 'connectionError');
  } finally {
    busy = false;
    refresh();
  }
};
