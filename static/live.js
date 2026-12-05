'use strict';
const get = id => document.getElementById(id);
const view = get('view'), start = get('start'), stop = get('stop');
const voice = get('voice'), record = get('record'), save = get('save');
const caption = get('caption'), notice = get('notice');
const viewer = get('viewer'), fullscreen = get('fullscreen'), flip = get('flip');
let current = null, recordingUrl = null, finishing = false;
const cameraAvailable = window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
start.disabled = !cameraAvailable;
get('setup').hidden = cameraAvailable;
voice.disabled = !window.speechSynthesis;
voice.checked = !voice.disabled;
record.disabled = typeof MediaRecorder === 'undefined';

function setExpanded(expanded) {
  viewer.classList.toggle('expanded', expanded);
  document.body.classList.toggle('camera-expanded', expanded);
  setMessage(fullscreen, expanded ? 'exitFullscreen' : 'fullscreen');
}
function closeFullscreen() {
  setExpanded(false);
  if (document.fullscreenElement === viewer) document.exitFullscreen().catch(() => {});
}
fullscreen.onclick = () => {
  if (viewer.classList.contains('expanded')) return closeFullscreen();
  setExpanded(true);
  // The viewport layout also works on phones without element fullscreen.
  if (document.fullscreenEnabled) viewer.requestFullscreen().catch(() => {});
};
document.addEventListener('fullscreenchange', () => {
  if (!current && document.fullscreenElement === viewer) closeFullscreen();
  else setExpanded(document.fullscreenElement === viewer);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && viewer.classList.contains('expanded')) closeFullscreen();
});

function speak(text) {
  if (!voice.checked || voice.disabled) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === 'ko' ? 'ko-KR' : 'en-US';
  const preferred = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().split(/[-_]/)[0] === language);
  if (preferred) utterance.voice = preferred;
  speechSynthesis.speak(utterance);
}
voice.onchange = () => {
  if (!voice.checked) window.speechSynthesis?.cancel();
};
document.addEventListener('camera-language-change', () => {
  window.speechSynthesis?.cancel();
  if (current) {
    current.spoken = '';
    current.request?.abort();
    setMessage(caption, 'waiting');
  } else {
    setMessage(caption, 'captionHint');
  }
});
function finish(message = 'stopped') {
  const session = current;
  if (!session) return;
  current = null;
  closeFullscreen();
  fullscreen.hidden = flip.hidden = true;
  cancelAnimationFrame(session.drawFrame);
  clearTimeout(session.timer);
  session.request?.abort();
  if (session.recorder && session.recorder.state !== 'inactive') session.recorder.stop();
  session.recordingStream?.getTracks().forEach(track => track.stop());
  session.stream?.getTracks().forEach(track => track.stop());
  view.srcObject = null;
  viewer.classList.remove('streaming');
  window.speechSynthesis?.cancel();
  get('snapshot').hidden = true;
  stop.hidden = true;
  start.hidden = false;
  start.disabled = finishing;
  record.disabled = typeof MediaRecorder === 'undefined' || finishing;
  setMessage(notice, message);
}
function recordVideo(session) {
  // Keep the recorder's track stable when a phone releases one lens to open another.
  const canvas = document.createElement('canvas');
  if (canvas.captureStream) {
    canvas.width = view.videoWidth;
    canvas.height = view.videoHeight;
    const ctx = canvas.getContext('2d', {alpha:false});
    const draw = () => {
      if (view.readyState >= 2 && view.videoWidth) {
        const scale = Math.min(canvas.width / view.videoWidth, canvas.height / view.videoHeight);
        const w = view.videoWidth * scale, h = view.videoHeight * scale;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(view, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      }
      session.drawFrame = requestAnimationFrame(draw);
    };
    session.recordingStream = canvas.captureStream(30);
    draw();
  }
  const recorder = new MediaRecorder(session.recordingStream || session.stream);
  const chunks = [];
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    const type = recorder.mimeType || chunks[0]?.type || 'video/webm';
    if (chunks.length) {
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
      recordingUrl = URL.createObjectURL(new Blob(chunks, {type}));
      save.href = recordingUrl;
      save.download = 'camera-' + Date.now() + (type.includes('mp4') ? '.mp4' : '.webm');
      save.hidden = false;
    }
    finishing = false;
    if (!current) {
      start.disabled = false;
      record.disabled = false;
    }
  };
  recorder.onerror = () => finish('recordError');
  recorder.start(1000);
  finishing = true;
  session.recorder = recorder;
}
async function describe(session) {
  if (session !== current) return;
  const source = session.stream;
  let delay = 1500;
  try {
    if (session.switching || !view.videoWidth || view.readyState < 2) return;
    const scale = Math.min(1, 768 / Math.max(view.videoWidth, view.videoHeight));
    const canvas = session.canvas;
    canvas.width = Math.max(1, Math.round(view.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(view.videoHeight * scale));
    canvas.getContext('2d').drawImage(view, 0, 0, canvas.width, canvas.height);
    session.request = new AbortController();
    const response = await fetch('/api/ask', {
      method:'POST', signal:session.request.signal, headers:{'Content-Type':'application/json'},
      body:JSON.stringify({image:canvas.toDataURL('image/jpeg', .78).split(',')[1],
        language, question:'In one short sentence, describe what is visible in this image.'})
    });
    if (!response.ok) throw new Error('Caption request failed');
    const {answer} = await response.json();
    if (current !== session || session.switching || source !== session.stream || session.request.signal.aborted) return;
    delete caption.dataset.i18n;
    caption.textContent = answer;
    setMessage(notice, session.recorder ? 'recordingLive' : 'liveStatus');
    if (answer !== session.spoken && voice.checked && !window.speechSynthesis?.speaking) {
      speak(answer);
      session.spoken = answer;
    }
  } catch (error) {
    if (session.request?.signal.aborted) return;
    if (session === current && !session.switching && source === session.stream) setMessage(notice, 'captionError');
    delay = 3500;
  } finally {
    if (session === current) session.timer = setTimeout(() => describe(session), delay);
  }
}
async function openCamera(session, lens) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio:false, video:{width:{ideal:1280}, height:{ideal:720}, ...lens}
  });
  if (current !== session) {
    stream.getTracks().forEach(track => track.stop());
    return;
  }
  session.stream = stream;
  stream.getVideoTracks()[0].onended = () => {
    if (current === session && session.stream === stream) finish('disconnected');
  };
  view.srcObject = stream;
  try {
    await view.play();
    if (current === session) viewer.classList.add('streaming');
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    throw error;
  }
}
async function refreshCameras(session) {
  const track = session.stream?.getVideoTracks()[0];
  if (!track || session.recorder && !session.recordingStream) return;
  let devices = [];
  try {
    devices = (await navigator.mediaDevices.enumerateDevices())
      .filter(device => device.kind === 'videoinput' && device.deviceId);
  } catch { /* Some browsers only expose facing modes. */ }
  if (current !== session || session.stream?.getVideoTracks()[0] !== track) return;
  session.cameras = devices;
  const modes = track.getCapabilities?.().facingMode || [];
  flip.hidden = !(devices.length > 1 || modes.includes('user') && modes.includes('environment'));
}
navigator.mediaDevices?.addEventListener?.('devicechange', () => {
  if (current && !current.switching) refreshCameras(current);
});
flip.onclick = async () => {
  const session = current;
  if (!session || session.switching || flip.hidden) return;
  const track = session.stream.getVideoTracks()[0];
  const {deviceId, facingMode} = track.getSettings();
  const devices = session.cameras || [];
  const index = devices.findIndex(device => device.deviceId === deviceId || device.label === track.label);
  const other = devices.length > 1 && devices[(index + 1) % devices.length];
  const previous = deviceId ? {deviceId:{exact:deviceId}} : {facingMode:{ideal:facingMode || 'environment'}};
  const opposite = facingMode === 'user' ? 'environment' : 'user';
  session.switching = flip.disabled = true;
  session.request?.abort();
  window.speechSynthesis?.cancel();
  setMessage(notice, 'switching');
  session.stream.getTracks().forEach(track => track.stop());
  session.stream = view.srcObject = null;
  try {
    if (facingMode || !other) {
      try {
        await openCamera(session, {facingMode:{exact:opposite}});
      } catch (error) {
        if (current !== session || !other || error.name === 'NotAllowedError') throw error;
        await openCamera(session, {deviceId:{exact:other.deviceId}});
      }
    } else {
      await openCamera(session, {deviceId:{exact:other.deviceId}});
    }
    if (current === session) {
      session.spoken = '';
      setMessage(caption, 'waiting');
      setMessage(notice, session.recorder ? 'recording' : 'liveStatus');
    }
  } catch {
    if (current !== session) return;
    try {
      await openCamera(session, previous);
      if (current === session) setMessage(notice, 'restored');
    } catch {
      if (current === session) finish('restart');
    }
  } finally {
    if (current === session) {
      session.switching = flip.disabled = false;
      refreshCameras(session);
    }
  }
};
start.onclick = async () => {
  if (current || finishing) return;
  const session = {canvas:document.createElement('canvas')};
  current = session;
  start.hidden = true;
  stop.hidden = false;
  record.disabled = true;
  setMessage(caption, 'firstFrame');
  setMessage(notice, 'opening');
  speak(translate('starting'));
  try {
    await openCamera(session, {facingMode:{ideal:'environment'}});
    if (current !== session) return;
    get('snapshot').hidden = fullscreen.hidden = false;
    flip.disabled = false;
    if (record.checked) recordVideo(session);
    refreshCameras(session);
    setMessage(notice, session.recorder ? 'recordingFirst' : 'firstScene');
    describe(session);
  } catch (error) {
    if (current === session) finish(error.name === 'NotAllowedError' ? 'permission' : 'cameraError');
  }
};
stop.onclick = () => finish();
document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
window.addEventListener('pagehide', () => finish());

get('snapshot').onclick = async () => {
  if (!current || !view.videoWidth || view.readyState < 2) return;
  const button = get('snapshot');
  button.disabled = true;
  try {
    const frame = document.createElement('canvas');
    const scale = Math.min(1, 1280 / Math.max(view.videoWidth, view.videoHeight));
    frame.width = Math.max(1, Math.round(view.videoWidth * scale));
    frame.height = Math.max(1, Math.round(view.videoHeight * scale));
    frame.getContext('2d').drawImage(view, 0, 0, frame.width, frame.height);
    await saveCameraPhoto(frame.toDataURL('image/jpeg', .84), get('snapshot-status'));
  } catch {
    // The upload helper displays the save error beside the button.
  } finally {
    button.disabled = false;
  }
};
