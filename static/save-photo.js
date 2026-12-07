async function saveCameraPhoto(jpeg, feedback) {
  setMessage(feedback, 'saving');
  try {
    const data = await (await fetch(jpeg)).blob();
    const response = await fetch('/api/photos', {
      method: 'POST', headers: {'Content-Type': 'image/jpeg'}, body: data
    });
    if (!response.ok) throw new Error('사진 전송 실패');
    delete feedback.dataset.i18n;
    feedback.textContent = '';
  } catch (error) {
    setMessage(feedback, 'saveError');
    throw error;
  }
}
