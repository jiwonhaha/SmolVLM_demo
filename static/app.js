const el = id => document.getElementById(id);
const file = el('file'), question = el('question'), statusLine = el('status');
let photo = '', history = [], busy = false;

function refresh() {
  el('ask').disabled = busy || !photo || !question.value.trim();
  el('take').disabled = busy;
  question.disabled = busy;
  el('retry').disabled = busy;
}
el('take').onclick = () => file.click();
question.oninput = refresh;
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
    const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    photo = canvas.toDataURL('image/jpeg', .84);
    el('preview').src = photo;
    el('preview').hidden = false;
    el('empty').hidden = true;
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
  if (busy || !photo || !question.value.trim()) return;
  const prompt = question.value.trim();
  const answerLanguage = language;
  busy = true;
  refresh();
  setMessage(statusLine, 'thinking');
  try {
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
