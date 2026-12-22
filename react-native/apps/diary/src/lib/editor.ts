/** Toolbar actions. Each one is a browser editing command, so existing HTML is kept. */
export type EditorCommand = { command: string; value?: string }

export const TOOLBAR: (EditorCommand & { label: string; name: string })[] = [
  { label: 'B', name: 'Bold', command: 'bold' },
  { label: 'I', name: 'Italic', command: 'italic' },
  { label: 'U', name: 'Underline', command: 'underline' },
  { label: 'H1', name: 'Heading 1', command: 'formatBlock', value: 'h1' },
  { label: 'H2', name: 'Heading 2', command: 'formatBlock', value: 'h2' },
  { label: 'Text', name: 'Plain text', command: 'formatBlock', value: 'p' },
  { label: '• List', name: 'Bulleted list', command: 'insertUnorderedList' },
  { label: '1. List', name: 'Numbered list', command: 'insertOrderedList' },
  { label: '☐', name: 'To-do', command: 'insertHTML', value: '<div><input type="checkbox">&nbsp;</div>' },
  { label: 'Undo', name: 'Undo', command: 'undo' },
  { label: 'Redo', name: 'Redo', command: 'redo' },
]

/**
 * Runs inside the phone's web view. It reports the body after each change.
 * A ticked box is written into the HTML, or it would be lost on save.
 */
export const EDITOR_SCRIPT = `
(function () {
  function send() {
    window.ReactNativeWebView.postMessage(document.body.innerHTML);
  }
  function tick(event) {
    var box = event.target;
    if (!box || box.type !== 'checkbox') return;
    if (box.checked) box.setAttribute('checked', '');
    else box.removeAttribute('checked');
    send();
  }
  window.diaryRun = function (command, value) {
    document.execCommand(command, false, value);
    send();
  };
  document.addEventListener('DOMContentLoaded', function () {
    document.body.addEventListener('input', send);
    document.body.addEventListener('change', tick);
  });
})();
`
