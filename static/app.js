const el = id => document.getElementById(id);
const file = el('file'), question = el('question'), statusLine = el('status');
let photo = '', history = [], busy = false;

function refresh() {
  el('ask').disabled = busy || !question.value.trim();
  el('take').disabled = busy;
  question.disabled = busy;
  el('retry').disabled = busy;
}
el('take').onclick = () => file.click();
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
  const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', .84);
}

file.onchange = async () => {
  const selected = file.files[0];
  if (!selected) return;
  busy = true;
  refresh();
  const url = URL.createObjectURL(selected);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    photo = jpegData(image);
    el('preview').src = photo;
    el('preview').dataset.alt = 'preview';
    el('preview').alt = translate('preview');
    setMessage(el('frame-label'), 'selectedPhoto');
    el('photo-credit').hidden = true;
    setMessage(el('take'), 'retake');
    el('answers').replaceChildren();
    history = [];
    question.value = '';
    question.dataset.placeholder = 'example';
    question.placeholder = translate('example');
    delete statusLine.dataset.i18n;
    statusLine.textContent = '';
    await saveSelected();
  } catch {
    setMessage(statusLine, 'photoError');
  } finally {
    URL.revokeObjectURL(url);
    file.value = '';
    busy = false;
    refresh();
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

document.querySelector('form').onsubmit = async event => {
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
