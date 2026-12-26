const ICONS = {
  'panel-left-close': '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/><path d="M15.5 10l-2 2 2 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  inbox: '<path d="M4 5h16v14H4z"/><path d="M4 14h5l1.5 2h3L15 14h5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  notes: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  pin: '<path d="M9 3h6l-1 6 4 4v2h-5v6l-1 1-1-1v-6H6v-2l4-4z"/>',
  tag: '<path d="M20.5 13.5L13 21l-9-9V4h8l8.5 8.5z"/><circle cx="8" cy="8" r="1.3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6V21a2 2 0 11-4 0v-.2a1.7 1.7 0 00-1.1-1.6 1.7 1.7 0 00-1.9.3l-.1.1A2 2 0 114.1 17l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.6-1H3a2 2 0 110-4h.2a1.7 1.7 0 001.6-1.1 1.7 1.7 0 00-.3-1.9L4.4 7A2 2 0 117.2 4.2l.1.1a1.7 1.7 0 001.9.3H9.3A1.7 1.7 0 0010.4 3V3a2 2 0 114 0v.2a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1A2 2 0 1120.2 7l-.1.1a1.7 1.7 0 00-.3 1.9v.1a1.7 1.7 0 001.6 1H21a2 2 0 110 4h-.2a1.7 1.7 0 00-1.4 1z"/>',
  'chevron-right': '<path d="M9 5l7 7-7 7"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v5h4M9 12h7M9 16h5"/>',
  trash: '<path d="M4 7h16M9 3h6l1 4H8zM6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  focus: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  bold: '<path d="M7 4h6a4 4 0 010 8H7zM7 12h7a4 4 0 010 8H7z"/>',
  italic: '<path d="M10 4h7M7 20h7M14 4l-4 16"/>',
  underline: '<path d="M7 4v7a5 5 0 0010 0V4M5 20h14"/>',
  strike: '<path d="M5 12h14M8 7a4 4 0 018 0M16 17a4 4 0 01-8 0"/>',
  heading: '<path d="M5 5v14M19 5v14M5 12h14"/>',
  bullets: '<circle cx="5" cy="7" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="17" r="1"/><path d="M9 7h11M9 12h11M9 17h11"/>',
  'ordered-list': '<path d="M10 7h10M10 12h10M10 17h10M4 5h2v4M4 13h2v2h-2v2h2"/>',
  quote: '<path d="M6 7h5v5H7c0 2 1 3 3 4M14 7h5v5h-4c0 2 1 3 3 4"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>',
  eraser: '<path d="M4 16l9-11a2 2 0 013 0l3 3a2 2 0 010 3L10 20H7z"/><path d="M12 9l6 6M9 20h11"/>',
  sparkles: '<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  wand: '<path d="M5 19L17 7M14 4l6 6M18 3l.7 1.8L20.5 5.5l-1.8.7L18 8l-.7-1.8L15.5 5.5l1.8-.7zM5 5l.8 2.2L8 8l-2.2.8L5 11l-.8-2.2L2 8l2.2-.8z"/>',
  'arrow-up': '<path d="M12 20V5M6 11l6-6 6 6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l2 2M19 4l1.5 1.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M3 3l18 18M10.6 6.1A10.8 10.8 0 0112 6c6 0 9.5 6 9.5 6a16.7 16.7 0 01-3.2 4M6.5 7.6A17.7 17.7 0 002.5 12S6 18 12 18a10 10 0 004.2-.9M14.1 14.1a3 3 0 01-4.2-4.2"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 21h16"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 9v5M12 17.2v.1"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
  insert: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14" transform="rotate(180 12 12)"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  arrow_left: '<path d="M20 12H4M10 6l-6 6 6 6"/>',
  close_small: '<path d="M6 6l12 12M18 6L6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 8.4A7 7 0 0118.6 9M17.9 15.6A7 7 0 015.4 15"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.2 9.5"/>',
  'arrow-circle-up': '<circle cx="12" cy="12" r="9"/><path d="M12 16V8M8.5 11.5L12 8l3.5 3.5"/>',
  filter: '<path d="M4 5h16M7 12h10M10 19h4"/>',
  chevron_left: '<path d="M15 5l-7 7 7 7"/>',
  spark: '<path d="M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z"/>',
};

export function icon(name, className = '') {
  const body = ICONS[name] || ICONS.note;
  const extra = className ? ` ${className}` : '';
  return `<svg class="icon-svg${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((node) => {
    const name = node.getAttribute('data-icon');
    if (name) node.innerHTML = icon(name);
  });
}
