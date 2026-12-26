const ALLOWED_TAGS = new Set([
  'P', 'DIV', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE', 'DEL',
  'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'SPAN',
]);

const DROP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'LINK', 'META',
  'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT',
]);

const BLOCK_TAGS = new Set([
  'P', 'DIV', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE',
]);

export function uid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function debounce(fn, delay = 300) {
  let timer;
  let lastArgs;
  const wrapped = (...args) => {
    lastArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn(...lastArgs);
    }, delay);
  };
  wrapped.flush = () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = undefined;
    fn(...lastArgs);
  };
  wrapped.cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  return wrapped;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function cleanNode(node) {
  if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.nodeValue ?? '');
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const tag = node.tagName.toUpperCase();
  if (DROP_TAGS.has(tag)) return null;

  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = document.createDocumentFragment();
    for (const child of [...node.childNodes]) {
      const cleaned = cleanNode(child);
      if (cleaned) fragment.appendChild(cleaned);
    }
    return fragment;
  }

  const element = document.createElement(tag.toLowerCase());
  for (const child of [...node.childNodes]) {
    const cleaned = cleanNode(child);
    if (cleaned) element.appendChild(cleaned);
  }
  return element;
}

/**
 * Erlaubt ausschließlich einfache Textformatierung. Fremde Stile, Skripte,
 * Bilder und Links werden entfernt, bevor Notizen geladen oder gespeichert werden.
 */
export function sanitizeHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = String(html ?? '');
  const container = document.createElement('div');
  for (const child of [...template.content.childNodes]) {
    const cleaned = cleanNode(child);
    if (cleaned) container.appendChild(cleaned);
  }
  return container.innerHTML;
}

/**
 * Wandelt gespeichertes HTML in lesbaren Klartext für Suche, Vorschau und KI-Kontext um.
 */
export function htmlToPlainText(html) {
  const source = String(html ?? '');
  const template = document.createElement('template');
  template.innerHTML = source;
  const chunks = [];

  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      chunks.push(node.nodeValue ?? '');
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toUpperCase();
    if (tag === 'BR') {
      chunks.push('\n');
      return;
    }
    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock) chunks.push('\n');
    for (const child of [...node.childNodes]) walk(child);
    if (isBlock) chunks.push('\n');
  };

  for (const child of [...template.content.childNodes]) walk(child);
  return chunks.join('').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function countWords(text) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/u).filter(Boolean).length;
}

export function readingMinutes(words) {
  return Math.max(1, Math.ceil(words / 220));
}

export function excerpt(text, maxLength = 132) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (flat.length <= maxLength) return flat;
  return `${flat.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function normalizeForSearch(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function sanitizeTag(value) {
  return String(value ?? '')
    .replace(/^#+/, '')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 28);
}

export function parseTags(value) {
  const seen = new Set();
  const result = [];
  for (const raw of String(value ?? '').split(',')) {
    const tag = sanitizeTag(raw);
    if (!tag) continue;
    const key = tag.toLocaleLowerCase('de-DE');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }
  return result;
}

export function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

export function isToday(iso) {
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && sameDay(date, new Date());
}

export function formatListDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (sameDay(date, now)) return `Heute, ${date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Gestern';
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('de-DE', sameYear
    ? { day: '2-digit', month: 'short' }
    : { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatNoteDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  let dayLabel;
  if (sameDay(date, now)) dayLabel = 'Heute';
  else if (sameDay(date, yesterday)) dayLabel = 'Gestern';
  else {
    dayLabel = date.toLocaleDateString('de-DE', {
      day: 'numeric',
      month: 'long',
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
    });
  }
  return `${dayLabel}, ${date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
}

export function formatSavedAt(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `Zuletzt gespeichert: ${formatListDate(iso)}`;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function normalizeBaseUrl(value) {
  const trimmed = String(value ?? '').trim().replace(/\/+$/, '');
  return trimmed || 'https://api.deepseek.com';
}

export function plainTextToHtml(text) {
  const blocks = String(text ?? '').replace(/\r/g, '').split(/\n{2,}/);
  return blocks
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function autoGrowTextarea(textarea, maxHeight = 150) {
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
}
