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
  { label: 'Undo', name: 'Undo', command: 'undo' },
  { label: 'Redo', name: 'Redo', command: 'redo' },
]

/** How the toolbar and the page name one format, so the toolbar can show what is on. */
export function formatKey(tool: EditorCommand): string {
  return tool.value ?? tool.command
}

/** What the page tells the app. */
export type EditorMessage =
  | { type: 'body'; html: string }
  | { type: 'title'; text: string }
  | { type: 'link'; href: string }
  | { type: 'focus'; field: 'title' | 'body' | null }
  | { type: 'format'; active: string[] }

export function parseEditorMessage(raw: unknown): EditorMessage | null {
  if (typeof raw !== 'string') return null
  let message: Record<string, unknown>
  try {
    message = JSON.parse(raw) as Record<string, unknown>
  } catch {
    return null
  }
  if (!message || typeof message !== 'object') return null
  if (message.type === 'body' && typeof message.html === 'string') {
    return { type: 'body', html: message.html }
  }
  if (message.type === 'title' && typeof message.text === 'string') {
    return { type: 'title', text: message.text }
  }
  if (message.type === 'link' && typeof message.href === 'string') {
    return { type: 'link', href: message.href }
  }
  if (message.type === 'format' && Array.isArray(message.active)) {
    return { type: 'format', active: message.active.filter((key) => typeof key === 'string') }
  }
  if (
    message.type === 'focus' &&
    (message.field === 'title' || message.field === 'body' || message.field === null)
  ) {
    return { type: 'focus', field: message.field }
  }
  return null
}

/**
 * Runs inside the note's page, on the phone and on the web. `DIARY` holds the
 * note. The body is set from a string, so broken markup in a note stays inside
 * the editable box and is never dropped on save.
 */
export const EDITOR_SCRIPT = `
(function () {
  var title, body, pages, range = null, formats = '';
  function post(message) {
    var text = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
    else window.parent.postMessage(text, '*');
  }
  function sendBody() { post({ type: 'body', html: body.innerHTML }); }
  function sendFormats() {
    var selection = window.getSelection();
    var active = [];
    if (selection.rangeCount && body.contains(selection.anchorNode)) {
      ['bold', 'italic', 'underline', 'insertUnorderedList', 'insertOrderedList'].forEach(function (name) {
        if (document.queryCommandState(name)) active.push(name);
      });
      var block = String(document.queryCommandValue('formatBlock') || '').toLowerCase();
      if (block === 'h1' || block === 'h2' || block === 'p') active.push(block);
    }
    var key = active.join(' ');
    if (key === formats) return;
    formats = key;
    post({ type: 'format', active: active });
  }
  function remember() {
    var selection = window.getSelection();
    if (selection.rangeCount && body.contains(selection.anchorNode)) {
      range = selection.getRangeAt(0).cloneRange();
    }
  }
  function intoBody() {
    var selection = window.getSelection();
    var inside = selection.rangeCount && body.contains(selection.anchorNode);
    body.focus({ preventScroll: true });
    if (inside) return;
    var next = range;
    if (!next || !body.contains(next.startContainer)) {
      next = document.createRange();
      next.selectNodeContents(body);
      next.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(next);
  }
  function showCaret() {
    var selection = window.getSelection();
    if (!selection.rangeCount || !document.activeElement || !document.activeElement.isContentEditable) return;
    var node = selection.anchorNode;
    var element = node && (node.nodeType === 1 ? node : node.parentElement);
    if (element) element.scrollIntoView({ block: 'nearest' });
  }
  window.diaryRun = function (command, value) {
    intoBody();
    document.execCommand(command, false, value);
    remember();
    sendBody();
    sendFormats();
  };
  window.diaryBlur = function () {
    if (document.activeElement) document.activeElement.blur();
  };
  window.diarySubpages = function (list) {
    pages.textContent = '';
    list.forEach(function (page) {
      var link = document.createElement('a');
      link.href = 'diary-note:' + page.id;
      link.textContent = page.title || 'Untitled';
      pages.appendChild(link);
    });
  };
  function start() {
    title = document.getElementById('diary-title');
    body = document.getElementById('diary-body');
    pages = document.getElementById('diary-subpages');
    title.textContent = DIARY.title;
    body.innerHTML = DIARY.body;
    window.diarySubpages(DIARY.subpages);
    body.addEventListener('input', sendBody);
    body.addEventListener('change', function (event) {
      var box = event.target;
      if (!box || box.type !== 'checkbox') return;
      if (box.checked) box.setAttribute('checked', '');
      else box.removeAttribute('checked');
      sendBody();
    });
    title.addEventListener('input', function () {
      post({ type: 'title', text: title.textContent.replace(/\\s*\\n\\s*/g, ' ') });
    });
    title.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      intoBody();
    });
    document.addEventListener('click', function (event) {
      var link = event.target.closest && event.target.closest('a');
      if (!link) return;
      var href = link.getAttribute('href') || '';
      if (href.charAt(0) === '#') return;
      event.preventDefault();
      post({ type: 'link', href: href });
    });
    document.addEventListener('selectionchange', remember);
    document.addEventListener('selectionchange', sendFormats);
    document.addEventListener('focusin', function (event) {
      post({ type: 'focus', field: event.target === title ? 'title' : body.contains(event.target) ? 'body' : null });
    });
    document.addEventListener('focusout', function () {
      post({ type: 'focus', field: null });
    });
    window.addEventListener('resize', showCaret);
    if (DIARY.focusTitle) title.focus();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
`
