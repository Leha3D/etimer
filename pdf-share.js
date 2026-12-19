// Both report screens share the exact file already displayed in their preview.
window.ETimerSharePDF = async function (file, url, feedback, isCurrent) {
  if (!file || !isCurrent()) return;
  const data = {files: [file]};
  try {
    if (navigator.share && navigator.canShare?.(data)) {
      await navigator.share(data);
      return;
    }
  } catch (error) {
    if (error.name === 'AbortError' || error.name === 'InvalidStateError') return;
  }
  if (!isCurrent()) return;
  const labels = {
    ru: ['Чтобы отправить файл, сохраните его на устройстве.', 'Сохранить PDF'],
    et: ['Faili saatmiseks salvesta see seadmesse.', 'Salvesta PDF'],
    en: ['Save the file to your device to send it.', 'Save PDF']
  };
  const [message, action] = labels[document.documentElement.lang] || labels.en;
  const link = document.createElement('a');
  link.textContent = action;
  link.href = url;
  link.download = file.name;
  link.className = 'pdf-share-save';
  feedback.replaceChildren(message + ' ', link);
};
