import {
  APP_VERSION,
  DEEPSEEK_BASE_URL,
  DEFAULT_MODEL_ID,
  VIEW_META,
} from './config.js';
import { hydrateIcons, icon } from './icons.js';
import { MuziStore } from './store.js';
import { MuziAssistant } from './ai/assistant.js';
import { AiError } from './ai/deepseek.js';
import { AppUpdater } from './updater.js';
import {
  autoGrowTextarea,
  countWords,
  debounce,
  escapeHtml,
  excerpt,
  formatBytes,
  formatListDate,
  formatNoteDate,
  formatSavedAt,
  htmlToPlainText,
  normalizeBaseUrl,
  normalizeForSearch,
  nowIso,
  plainTextToHtml,
  readingMinutes,
  sanitizeHtml,
  sanitizeTag,
  uid,
} from './utils.js';

const $ = (id) => document.getElementById(id);

hydrateIcons();

const els = {
  app: $('app'),
  sidebar: $('sidebar'),
  collapseSidebarBtn: $('collapseSidebarBtn'),
  newNoteSidebarBtn: $('newNoteSidebarBtn'),
  searchInput: $('searchInput'),
  searchClearBtn: $('searchClearBtn'),
  sidebarTags: $('sidebarTags'),
  sidebarTagTotal: $('sidebarTagTotal'),
  openSettingsBtn: $('openSettingsBtn'),
  notesPanel: $('notesPanel'),
  showSidebarBtn: $('showSidebarBtn'),
  notesEyebrow: $('notesEyebrow'),
  notesHeading: $('notesHeading'),
  notesCount: $('notesCount'),
  notesSubtitle: $('notesSubtitle'),
  notesList: $('notesList'),
  editorPanel: $('editorPanel'),
  editorEmpty: $('editorEmpty'),
  editorEmptyTitle: $('editorEmptyTitle'),
  editorEmptyText: $('editorEmptyText'),
  newNoteEmptyBtn: $('newNoteEmptyBtn'),
  editorActive: $('editorActive'),
  showSidebarFromEditorBtn: $('showSidebarFromEditorBtn'),
  editorBreadcrumb: $('editorBreadcrumb'),
  pinBtn: $('pinBtn'),
  deleteNoteBtn: $('deleteNoteBtn'),
  focusBtn: $('focusBtn'),
  focusBtnLabel: $('focusBtnLabel'),
  editorScroll: $('editorScroll'),
  noteDate: $('noteDate'),
  noteReadInfo: $('noteReadInfo'),
  noteTitle: $('noteTitle'),
  noteTags: $('noteTags'),
  addTagBtn: $('addTagBtn'),
  tagInput: $('tagInput'),
  editor: $('editor'),
  editorPlaceholder: $('editorPlaceholder'),
  saveDot: $('saveDot'),
  saveStatus: $('saveStatus'),
  wordCount: $('wordCount'),
  savedAt: $('savedAt'),
  aiOrb: $('aiOrb'),
  aiPanel: $('aiPanel'),
  aiModelLabel: $('aiModelLabel'),
  aiCloseBtn: $('aiCloseBtn'),
  aiMessages: $('aiMessages'),
  aiForm: $('aiForm'),
  aiInput: $('aiInput'),
  aiSendBtn: $('aiSendBtn'),
  settingsOverlay: $('settingsOverlay'),
  settingsCloseBtn: $('settingsCloseBtn'),
  settingsCancelBtn: $('settingsCancelBtn'),
  settingsSaveBtn: $('settingsSaveBtn'),
  apiKeyInput: $('apiKeyInput'),
  toggleKeyBtn: $('toggleKeyBtn'),
  modelLabel: $('modelLabel'),
  baseUrlInput: $('baseUrlInput'),
  modelInput: $('modelInput'),
  storageNotesCount: $('storageNotesCount'),
  storageSize: $('storageSize'),
  storageUpdated: $('storageUpdated'),
  exportBtn: $('exportBtn'),
  importBtn: $('importBtn'),
  resetDataBtn: $('resetDataBtn'),
  importFileInput: $('importFileInput'),
  confirmOverlay: $('confirmOverlay'),
  confirmTitle: $('confirmTitle'),
  confirmMessage: $('confirmMessage'),
  confirmCancelBtn: $('confirmCancelBtn'),
  confirmOkBtn: $('confirmOkBtn'),
  toast: $('toast'),
  updateBanner: $('updateBanner'),
  updateBannerText: $('updateBannerText'),
  updateBannerLaterBtn: $('updateBannerLaterBtn'),
  updateBannerApplyBtn: $('updateBannerApplyBtn'),
  currentVersionLabel: $('currentVersionLabel'),
  updateStatusBadge: $('updateStatusBadge'),
  updateStatusBadgeText: $('updateStatusBadgeText'),
  updateStatusText: $('updateStatusText'),
  updateReleaseNotes: $('updateReleaseNotes'),
  updateLastChecked: $('updateLastChecked'),
  checkUpdateBtn: $('checkUpdateBtn'),
};

const searchField = els.searchInput.closest('.search-field');
const navItems = [...document.querySelectorAll('.nav-item')];
const quickActionButtons = [...document.querySelectorAll('[data-ai-action]')];
const toolbarButtons = [...document.querySelectorAll('.editor-toolbar .tool-btn')];
const advancedSettings = document.querySelector('.advanced-settings');

const store = new MuziStore().init();
const assistant = new MuziAssistant(() => store.settings);
const updater = new AppUpdater({ currentVersion: APP_VERSION });

let activeView = VIEW_META[store.ui.view] ? store.ui.view : 'all';
let activeTag = activeView === 'tags' ? store.ui.activeTag : null;
let activeNoteId = store.ui.activeNoteId;
let searchQuery = '';
let sidebarCollapsed = store.ui.sidebarCollapsed;
let focusMode = false;
let renderedEditorNoteId = null;
let saveState = 'saved';
let saveErrorShown = false;
let toastTimer = null;
let settingsReturnFocus = null;
let confirmCallback = null;
let confirmReturnFocus = null;
let aiOpen = false;
let aiPending = false;
let aiController = null;
const aiConversations = new Map();
let latestUpdateState = updater.getState();
let previousUpdateStatus = latestUpdateState.status;
let updateDismissed = false;

const schedulePersist = debounce(() => persistNow(), 450);

/* ================================================================
   Hilfen
   ================================================================ */

function normalizePlainText(text) {
  return String(text ?? '').replace(/\r/g, '').replace(/\u00a0/g, ' ').trim();
}

function currentNote() {
  return activeNoteId ? store.getNote(activeNoteId) : null;
}

function getFilteredNotes() {
  return store.filterNotes({
    view: activeView,
    tag: activeView === 'tags' ? activeTag : null,
    query: searchQuery,
  });
}

function sameTag(a, b) {
  return normalizeForSearch(a) === normalizeForSearch(b);
}

function updateSearchClear() {
  const hasQuery = els.searchInput.value.length > 0;
  searchField.classList.toggle('has-query', hasQuery);
  els.searchClearBtn.setAttribute('aria-hidden', String(!hasQuery));
  els.searchClearBtn.tabIndex = hasQuery ? 0 : -1;
}

function showToast(message, duration = 3000) {
  if (!message) return;
  window.clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => els.toast.classList.remove('is-visible'), duration);
}

function setSaveState(state) {
  saveState = state;
  els.saveDot.classList.toggle('is-saving', state === 'saving');
  els.saveDot.classList.toggle('is-error', state === 'error');
  els.saveStatus.textContent = state === 'saving'
    ? 'Speichert …'
    : state === 'error'
      ? 'Speichern nicht möglich'
      : 'Lokal gespeichert';
}

function updateModelLabels() {
  const label = assistant.displayName;
  els.aiModelLabel.textContent = label;
  els.modelLabel.textContent = label;
}

/* ================================================================
   Rendering: Sidebar, Notizliste, Editor
   ================================================================ */

function renderSidebar() {
  const counts = store.getCounts();
  for (const item of navItems) {
    const view = item.dataset.view;
    item.classList.toggle('is-active', view === activeView);
    const badge = item.querySelector('.nav-count');
    if (badge) badge.textContent = String(counts[view] ?? 0);
  }

  const tagCounts = store.getTagCounts();
  els.sidebarTagTotal.textContent = tagCounts.length ? `${tagCounts.length}` : '';
  els.sidebarTags.innerHTML = tagCounts.length
    ? tagCounts.map(({ tag, count }) => {
        const active = activeView === 'tags' && activeTag && sameTag(activeTag, tag);
        return `<button class="tag-chip${active ? ' is-active' : ''}" type="button" data-tag="${escapeHtml(tag)}" aria-pressed="${active ? 'true' : 'false'}">#${escapeHtml(tag)} <span class="tag-count">${count}</span></button>`;
      }).join('')
    : '<p class="tags-empty">Noch keine Tags. Gib einer Notiz einen Tag, um sie hier zu ordnen.</p>';
}

function noteCardMarkup(note) {
  const active = note.id === activeNoteId;
  const title = note.title.trim();
  const preview = excerpt(note.plainText || '', 138) || 'Noch kein Inhalt …';
  const tags = note.tags.slice(0, 3).map((tag) => `<span class="mini-tag">#${escapeHtml(tag)}</span>`).join('');
  return `<button class="note-card${active ? ' is-active' : ''}${title ? '' : ' is-untitled'}" type="button" data-note-id="${escapeHtml(note.id)}" aria-pressed="${active ? 'true' : 'false'}">
    <span class="note-card-top">
      <span class="note-card-date">${escapeHtml(formatListDate(note.updatedAt))}</span>
      ${note.pinned ? `<span class="note-card-pin" title="Angeheftet">${icon('pin')}</span>` : ''}
    </span>
    <span class="note-card-title">${escapeHtml(title || 'Ohne Titel')}</span>
    <span class="note-card-excerpt">${escapeHtml(preview)}</span>
    ${tags ? `<span class="note-card-tags">${tags}</span>` : ''}
  </button>`;
}

function notesEmptyMarkup() {
  const query = searchQuery.trim();
  let title;
  let message;
  if (query) {
    title = 'Keine Treffer';
    message = `Für „${escapeHtml(query)}“ gibt es in diesem Bereich keine Notiz.`;
  } else if (store.notes.length === 0) {
    title = 'Dein Raum ist noch leer';
    message = 'Beginne mit deinem ersten Gedanken. Er bleibt nur auf diesem Gerät.';
  } else if (activeView === 'inbox') {
    title = 'Deine Inbox ist leer';
    message = 'Notizen ohne Tag landen hier – oder du beginnst einfach mit einer neuen.';
  } else if (activeView === 'today') {
    title = 'Heute ist noch nichts passiert';
    message = 'Sobald du heute eine Notiz bearbeitest, erscheint sie hier.';
  } else if (activeView === 'pinned') {
    title = 'Noch nichts angeheftet';
    message = 'Hefte eine Notiz mit der Nadel oben rechts an, damit sie immer griffbereit bleibt.';
  } else if (activeView === 'tags') {
    title = 'Noch keine Notizen mit Tags';
    message = 'Füge einer Notiz einen Tag hinzu – dann erscheint sie hier sortiert.';
  } else {
    title = 'Noch keine Notizen';
    message = 'Mit „Neue Notiz“ beginnst du mit einem leeren Blatt.';
  }
  return `<div class="notes-empty">
    <span class="empty-mark">${icon('notes')}</span>
    <strong>${title}</strong>
    <p>${message}</p>
  </div>`;
}

function updateNotesHeader(count) {
  const meta = VIEW_META[activeView] || VIEW_META.all;
  els.notesEyebrow.textContent = meta.eyebrow;
  const heading = activeView === 'tags' && activeTag ? `#${activeTag}` : meta.title;
  els.notesHeading.textContent = heading;
  els.notesCount.textContent = String(count);
  const query = searchQuery.trim();
  els.notesSubtitle.textContent = query
    ? `Treffer für „${query}“ in ${meta.label}.`
    : activeView === 'tags' && activeTag
      ? `Notizen mit dem Tag „${activeTag}“.`
      : meta.subtitle;
}

function renderNotesList() {
  const filtered = getFilteredNotes();
  updateNotesHeader(filtered.length);
  els.notesList.innerHTML = filtered.length
    ? filtered.map(noteCardMarkup).join('')
    : notesEmptyMarkup();
}

function emptyEditorCopy() {
  const query = searchQuery.trim();
  if (query) {
    return {
      title: 'Keine Notiz gefunden',
      text: `Für „${query}“ gibt es in diesem Bereich keinen Treffer.`,
    };
  }
  if (store.notes.length === 0) {
    return {
      title: 'Dein Raum ist noch leer',
      text: 'Beginne mit deinem ersten Gedanken – er bleibt lokal auf diesem Gerät.',
    };
  }
  return {
    title: 'Noch keine Notiz ausgewählt',
    text: 'Wähle links eine Notiz aus oder beginne mit einem leeren Blatt.',
  };
}

function renderNoteMeta(note) {
  const meta = VIEW_META[activeView] || VIEW_META.all;
  els.editorBreadcrumb.textContent = activeView === 'tags' && activeTag
    ? `Tags · ${activeTag}`
    : meta.label;

  els.pinBtn.classList.toggle('is-active', note.pinned);
  els.pinBtn.setAttribute('aria-pressed', note.pinned ? 'true' : 'false');
  els.pinBtn.title = note.pinned ? 'Anheftung lösen' : 'Notiz anheften';
  els.pinBtn.setAttribute('aria-label', note.pinned ? 'Anheftung lösen' : 'Notiz anheften');

  els.noteDate.textContent = formatNoteDate(note.updatedAt);
  els.noteTags.innerHTML = note.tags.map((tag) => `<span class="note-tag">#${escapeHtml(tag)}<button type="button" data-remove-tag="${escapeHtml(tag)}" title="Tag „${escapeHtml(tag)}“ entfernen" aria-label="Tag ${escapeHtml(tag)} entfernen">${icon('x')}</button></span>`).join('');
}

function updateEditorIndicators() {
  const text = normalizePlainText(els.editor.innerText);
  const words = countWords(text);
  els.wordCount.textContent = words === 1 ? '1 Wort' : `${words} Wörter`;
  els.noteReadInfo.textContent = `${readingMinutes(words)} Min. Lesezeit`;
  els.editorPlaceholder.hidden = text.length > 0;
}

function renderEditorArea() {
  const note = currentNote();
  if (!note) {
    renderedEditorNoteId = null;
    els.editorActive.hidden = true;
    els.editorEmpty.hidden = false;
    const copy = emptyEditorCopy();
    els.editorEmptyTitle.textContent = copy.title;
    els.editorEmptyText.textContent = copy.text;
    return;
  }

  els.editorEmpty.hidden = true;
  els.editorActive.hidden = false;

  if (renderedEditorNoteId !== note.id) {
    renderedEditorNoteId = note.id;
    els.noteTitle.value = note.title;
    els.editor.innerHTML = sanitizeHtml(note.html);
    els.tagInput.hidden = true;
    els.tagInput.value = '';
    els.addTagBtn.hidden = false;
    els.editorScroll.scrollTop = 0;
    setSaveState('saved');
    els.savedAt.textContent = formatSavedAt(note.updatedAt);
  }

  renderNoteMeta(note);
  updateEditorIndicators();
  if (saveState === 'saved') els.saveStatus.textContent = 'Lokal gespeichert';
}

function reconcileActiveNote() {
  if (activeView !== 'tags') {
    activeTag = null;
  } else if (activeTag && !store.getAllTags().some((tag) => sameTag(tag, activeTag))) {
    activeTag = null;
  }
  const list = getFilteredNotes();
  if (!activeNoteId || !list.some((note) => note.id === activeNoteId)) {
    activeNoteId = list[0]?.id ?? null;
  }
  store.updateUi({ view: activeView, activeTag, activeNoteId, sidebarCollapsed });
}

function renderAll() {
  renderSidebar();
  renderNotesList();
  renderEditorArea();
  if (aiOpen) renderAiConversation();
}

/* ================================================================
   Speichern
   ================================================================ */

function persistNow() {
  const note = currentNote();
  if (!note) return;
  const cleanHtml = sanitizeHtml(els.editor.innerHTML);
  note.title = els.noteTitle.value;
  note.html = cleanHtml;
  note.plainText = normalizePlainText(els.editor.innerText);
  note.updatedAt = nowIso();
  const ok = store.saveNotes();
  if (ok) {
    setSaveState('saved');
    els.savedAt.textContent = formatSavedAt(store.lastSavedAt || note.updatedAt);
    els.noteDate.textContent = formatNoteDate(note.updatedAt);
    if (!searchQuery.trim()) renderNotesList();
    renderSidebar();
    if (!els.settingsOverlay.hidden) updateStorageStats();
    saveErrorShown = false;
  } else {
    setSaveState('error');
    if (!saveErrorShown) {
      saveErrorShown = true;
      showToast('Deine Änderung konnte nicht lokal gespeichert werden. Prüfe den Speicherplatz deines Browsers.', 4500);
    }
  }
}

function flushPendingSave() {
  schedulePersist.flush();
}

function onTitleInput() {
  const note = currentNote();
  if (!note) return;
  store.updateNote(note.id, { title: els.noteTitle.value }, { save: false });
  setSaveState('saving');
  schedulePersist();
}

function onEditorInput() {
  const note = currentNote();
  if (!note) return;
  store.updateNote(note.id, {
    title: els.noteTitle.value,
    html: els.editor.innerHTML,
    plainText: normalizePlainText(els.editor.innerText),
  }, { save: false });
  updateEditorIndicators();
  setSaveState('saving');
  schedulePersist();
}

/* ================================================================
   Navigation, Suche, Fokus
   ================================================================ */

function setSearchQuery(value) {
  searchQuery = value;
  if (els.searchInput.value !== value) els.searchInput.value = value;
  updateSearchClear();
}

function selectNote(id) {
  if (!id || id === activeNoteId) return;
  flushPendingSave();
  activeNoteId = id;
  store.updateUi({ activeNoteId });
  renderAll();
}

function applyFilterChange({ clearSearch = false } = {}) {
  flushPendingSave();
  if (clearSearch) setSearchQuery('');
  reconcileActiveNote();
  renderAll();
}

function focusSearch() {
  if (aiOpen) closeAiPanel();
  els.searchInput.focus();
  els.searchInput.select();
}

function createNote() {
  flushPendingSave();

  if (activeView === 'pinned') {
    activeView = 'all';
    activeTag = null;
    store.setView('all');
  } else if (activeView === 'tags' && !activeTag) {
    activeView = 'inbox';
    activeTag = null;
    store.setView('inbox');
  }

  const tags = activeView === 'tags' && activeTag ? [activeTag] : [];
  const note = store.createNote({ tags });
  setSearchQuery('');
  activeNoteId = note.id;
  renderedEditorNoteId = null;
  store.updateUi({ view: activeView, activeTag, activeNoteId, sidebarCollapsed });
  renderAll();
  els.noteTitle.focus();
  showToast('Neue Notiz angelegt.');
}

function showSidebar() {
  if (focusMode) {
    focusMode = false;
    updateFocusUi();
  }
  sidebarCollapsed = false;
  store.updateUi({ sidebarCollapsed });
  applyShellClasses();
}

function applyShellClasses() {
  els.app.classList.toggle('sidebar-collapsed', sidebarCollapsed);
  els.app.classList.toggle('focus-mode', focusMode);
}

function updateFocusUi() {
  els.focusBtn.classList.toggle('is-active', focusMode);
  els.focusBtn.setAttribute('aria-pressed', focusMode ? 'true' : 'false');
  els.focusBtnLabel.textContent = focusMode ? 'Fokus beenden' : 'Fokus';
  els.focusBtn.title = focusMode ? 'Fokusmodus beenden (Strg+Umschalt+F)' : 'Fokusmodus (Strg+Umschalt+F)';
}

function toggleFocus() {
  focusMode = !focusMode;
  if (!focusMode) {
    sidebarCollapsed = false;
    store.updateUi({ sidebarCollapsed });
  }
  applyShellClasses();
  updateFocusUi();
}

/* ================================================================
   Tags und Anheften
   ================================================================ */

function showTagInput() {
  if (!currentNote()) return;
  els.addTagBtn.hidden = true;
  els.tagInput.hidden = false;
  els.tagInput.value = '';
  els.tagInput.focus();
}

function hideTagInput() {
  els.tagInput.value = '';
  els.tagInput.hidden = true;
  els.addTagBtn.hidden = false;
}

function commitTagInput() {
  const note = currentNote();
  if (!note) {
    hideTagInput();
    return;
  }
  const tag = sanitizeTag(els.tagInput.value);
  if (!tag) {
    hideTagInput();
    return;
  }
  if (note.tags.some((item) => sameTag(item, tag))) {
    showToast(`Der Tag „${tag}“ ist schon vorhanden.`);
    els.tagInput.select();
    return;
  }
  flushPendingSave();
  store.updateNote(note.id, { tags: [...note.tags, tag], touch: true, save: true });
  hideTagInput();
  reconcileActiveNote();
  renderAll();
  showToast(`Tag „${tag}“ hinzugefügt.`);
}

function removeTag(tag) {
  const note = currentNote();
  if (!note) return;
  flushPendingSave();
  store.updateNote(note.id, { tags: note.tags.filter((item) => !sameTag(item, tag)), touch: true, save: true });
  reconcileActiveNote();
  renderAll();
  showToast(`Tag „${tag}“ entfernt.`);
}

function togglePin() {
  const note = currentNote();
  if (!note) return;
  flushPendingSave();
  store.updateNote(note.id, { pinned: !note.pinned }, { touch: false, save: true });
  reconcileActiveNote();
  renderAll();
  showToast(note.pinned ? 'Notiz angeheftet.' : 'Anheftung gelöst.');
}

/* ================================================================
   Formatierung
   ================================================================ */

function applyFormat(button) {
  if (!currentNote()) return;
  els.editor.focus();
  const command = button.dataset.command;
  const block = button.dataset.block;
  try {
    document.execCommand('styleWithCSS', false, false);
    if (command) {
      document.execCommand(command, false, null);
    } else if (block) {
      document.execCommand('formatBlock', false, block === 'p' ? 'div' : block);
    }
  } catch (error) {
    // execCommand ist in älteren Browsern eingeschränkt; der Editor bleibt editierbar.
  }
  onEditorInput();
}

/* ================================================================
   Toast, Bestätigungsdialog, Einstellungen
   ================================================================ */

function updateStorageStats() {
  els.storageNotesCount.textContent = String(store.notes.length);
  els.storageSize.textContent = formatBytes(store.getUsedBytes());
  const updated = store.lastSavedAt || store.notes.map((note) => note.updatedAt).sort().at(-1);
  els.storageUpdated.textContent = updated ? formatListDate(updated) : '–';
}

function settingsFormValues() {
  const baseUrl = normalizeBaseUrl(els.baseUrlInput.value);
  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch (error) {
    return { error: 'Bitte gib eine gültige API-Basis-URL ein (z. B. https://api.deepseek.com).', field: els.baseUrlInput };
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { error: 'Die API-Basis-URL muss mit https:// oder http:// beginnen.', field: els.baseUrlInput };
  }
  return {
    apiKey: els.apiKeyInput.value.trim(),
    baseUrl,
    model: els.modelInput.value.trim() || DEFAULT_MODEL_ID,
  };
}

function fillSettingsForm() {
  els.apiKeyInput.value = store.settings.apiKey || '';
  els.baseUrlInput.value = store.settings.baseUrl || DEEPSEEK_BASE_URL;
  els.modelInput.value = store.settings.model || DEFAULT_MODEL_ID;
  els.apiKeyInput.type = 'password';
  const toggleIcon = els.toggleKeyBtn.querySelector('.icon');
  if (toggleIcon) toggleIcon.innerHTML = icon('eye');
  els.toggleKeyBtn.title = 'Key anzeigen';
  els.toggleKeyBtn.setAttribute('aria-label', 'Key anzeigen');
  if (advancedSettings) {
    advancedSettings.open = (store.settings.baseUrl && normalizeBaseUrl(store.settings.baseUrl) !== DEEPSEEK_BASE_URL) ||
      (store.settings.model && store.settings.model !== DEFAULT_MODEL_ID);
  }
  updateModelLabels();
  updateStorageStats();
}

function openSettings() {
  flushPendingSave();
  settingsReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  fillSettingsForm();
  els.settingsOverlay.hidden = false;
  requestAnimationFrame(() => {
    els.apiKeyInput.focus();
    if (els.apiKeyInput.value) els.apiKeyInput.setSelectionRange(els.apiKeyInput.value.length, els.apiKeyInput.value.length);
  });
}

function closeSettings() {
  if (els.settingsOverlay.hidden) return;
  els.settingsOverlay.hidden = true;
  if (settingsReturnFocus?.isConnected) settingsReturnFocus.focus();
  settingsReturnFocus = null;
}

function saveSettings() {
  const values = settingsFormValues();
  if (values.error) {
    showToast(values.error);
    values.field?.focus();
    return;
  }
  store.updateSettings(values);
  const ok = store.saveSettings();
  updateModelLabels();
  if (aiOpen) renderAiConversation();
  closeSettings();
  showToast(ok ? 'Einstellungen gespeichert. Der API-Key bleibt lokal.' : 'Die Einstellungen konnten nicht lokal gespeichert werden.');
}

function exportBackup() {
  flushPendingSave();
  const backup = store.makeBackup();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `muzi-notes-sicherung-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  showToast('Sicherung exportiert – ohne API-Key.');
}

async function importBackupFromFile(file) {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const rawNotes = Array.isArray(parsed) ? parsed : parsed?.notes;
    if (!Array.isArray(rawNotes)) throw new Error('Keine Notizliste gefunden');
    const cleaned = rawNotes
      .filter((item) => item && typeof item === 'object')
      .map((item) => {
        const originalHtml = typeof item.html === 'string' ? item.html : '';
        const plain = typeof item.plainText === 'string' ? item.plainText : '';
        const sanitized = sanitizeHtml(originalHtml || plainTextToHtml(plain));
        return {
          ...item,
          html: sanitized,
          plainText: htmlToPlainText(sanitized) || plain,
          tags: Array.isArray(item.tags) ? item.tags : [],
        };
      });
    flushPendingSave();
    const count = store.importNotes(cleaned);
    if (count > 0) {
      activeView = 'all';
      activeTag = null;
      searchQuery = '';
      els.searchInput.value = '';
      updateSearchClear();
      store.setView('all');
      reconcileActiveNote();
      renderAll();
      updateStorageStats();
      showToast(count === 1 ? 'Eine Notiz wurde importiert.' : `${count} Notizen wurden importiert.`);
    } else {
      showToast('Keine neuen Notizen in dieser Sicherung gefunden.');
    }
  } catch (error) {
    showToast('Die Sicherung konnte nicht gelesen werden. Ist es eine gültige Muzi-Notes-Datei?', 4200);
  }
}

function openConfirm({ title, message, confirmLabel = 'Löschen', onConfirm }) {
  confirmCallback = onConfirm;
  confirmReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  els.confirmTitle.textContent = title;
  els.confirmMessage.textContent = message;
  els.confirmOkBtn.textContent = confirmLabel;
  els.confirmOverlay.hidden = false;
  requestAnimationFrame(() => els.confirmCancelBtn.focus());
}

function closeConfirm({ restoreFocus = true } = {}) {
  if (els.confirmOverlay.hidden) return;
  els.confirmOverlay.hidden = true;
  confirmCallback = null;
  if (restoreFocus && confirmReturnFocus?.isConnected) confirmReturnFocus.focus();
  confirmReturnFocus = null;
}

function requestDeleteActiveNote() {
  const note = currentNote();
  if (!note) return;
  const title = note.title.trim() || 'Diese Notiz';
  openConfirm({
    title: 'Notiz löschen?',
    message: `„${title}“ wird endgültig von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.`,
    confirmLabel: 'Notiz löschen',
    onConfirm: () => {
      schedulePersist.cancel();
      store.deleteNote(note.id);
      aiConversations.delete(note.id);
      activeNoteId = null;
      renderedEditorNoteId = null;
      reconcileActiveNote();
      renderAll();
      showToast('Notiz gelöscht.');
    },
  });
}

function requestResetData() {
  openConfirm({
    title: 'Alle lokalen Daten löschen?',
    message: 'Alle Notizen, Tags, Einstellungen und dein lokal gespeicherter API-Key werden gelöscht. Muzi Notes startet danach mit einer Begrüßungsnotiz.',
    confirmLabel: 'Alles löschen',
    onConfirm: () => {
      schedulePersist.cancel();
      if (aiController) aiController.abort();
      aiConversations.clear();
      store.resetAll();
      activeView = 'all';
      activeTag = null;
      activeNoteId = store.notes[0]?.id ?? null;
      store.updateUi({ view: activeView, activeTag, activeNoteId, sidebarCollapsed });
      searchQuery = '';
      els.searchInput.value = '';
      updateSearchClear();
      renderedEditorNoteId = null;
      closeSettings();
      if (aiOpen) renderAiConversation();
      renderAll();
      updateModelLabels();
      showToast('Alle lokalen Daten wurden gelöscht.');
    },
  });
}

/* ================================================================
   Muzi AI
   ================================================================ */

function aiConversationKey() {
  return activeNoteId || 'no-note';
}

function getConversation(key = aiConversationKey()) {
  let messages = aiConversations.get(key);
  if (!messages) {
    messages = [];
    aiConversations.set(key, messages);
  }
  return messages;
}

function findAiMessage(id) {
  return getConversation().find((message) => message.id === id) || null;
}

function openAiPanel() {
  aiOpen = true;
  els.aiPanel.classList.add('is-open');
  els.aiPanel.setAttribute('aria-hidden', 'false');
  els.aiOrb.setAttribute('aria-expanded', 'true');
  updateModelLabels();
  renderAiConversation();
  requestAnimationFrame(() => els.aiInput.focus());
}

function closeAiPanel() {
  if (!aiOpen) return;
  aiOpen = false;
  els.aiPanel.classList.remove('is-open');
  els.aiPanel.setAttribute('aria-hidden', 'true');
  els.aiOrb.setAttribute('aria-expanded', 'false');
  els.aiOrb.focus();
}

function updateAiControls() {
  const note = currentNote();
  const hasText = Boolean(note && (note.plainText || '').trim());
  for (const button of quickActionButtons) {
    button.disabled = aiPending || !note || !hasText;
    button.title = !note
      ? 'Öffne zuerst eine Notiz.'
      : !hasText
        ? 'Schreibe zuerst ein paar Gedanken in die Notiz.'
        : '';
  }
  els.aiSendBtn.disabled = aiPending || !els.aiInput.value.trim();
}

function aiWelcomeMarkup() {
  const configured = assistant.isConfigured();
  const note = currentNote();
  const hasText = Boolean(note && (note.plainText || '').trim());
  if (!configured) {
    return `<div class="ai-welcome">
      <span class="ai-welcome-orb">${icon('sparkles')}</span>
      <strong>Fast bereit für Muzi AI</strong>
      <p>Hinterlege deinen DeepSeek API-Key in den Einstellungen. Er bleibt lokal auf diesem Gerät und wird nur für deine KI-Anfragen verwendet.</p>
      <button class="secondary-btn" type="button" data-ai-open-settings>${icon('key')} API-Key hinterlegen</button>
    </div>`;
  }
  if (!note) {
    return `<div class="ai-welcome">
      <span class="ai-welcome-orb">${icon('sparkles')}</span>
      <strong>Frag Muzi, was dich beschäftigt.</strong>
      <p>Öffne eine Notiz, damit ich mich auf ihren Inhalt beziehen kann. Du kannst mir aber auch allgemein eine Frage stellen.</p>
    </div>`;
  }
  if (!hasText) {
    return `<div class="ai-welcome">
      <span class="ai-welcome-orb">${icon('sparkles')}</span>
      <strong>Deine Notiz ist noch leer.</strong>
      <p>Schreibe zuerst ein paar Gedanken. Danach kann ich sie für dich zusammenfassen, in Stichpunkte bringen oder sprachlich glätten.</p>
    </div>`;
  }
  return `<div class="ai-welcome">
    <span class="ai-welcome-orb">${icon('sparkles')}</span>
    <strong>Was soll ich mit deiner Notiz machen?</strong>
    <p>Wähle eine kurze Aktion für die aktuelle Notiz oder stelle unten eine freie Frage. Ich lese nur den Text, den du gerade geöffnet hast.</p>
  </div>`;
}

function aiMessageMarkup(message) {
  if (message.role === 'user') {
    return `<div class="ai-message is-user"><div class="ai-bubble">${escapeHtml(message.content)}</div></div>`;
  }
  if (message.loading) {
    return `<div class="ai-message is-assistant"><div class="ai-bubble is-loading" aria-label="Muzi AI denkt nach"><i></i><i></i><i></i></div></div>`;
  }
  const actions = [];
  if (!message.error) {
    actions.push(`<button class="ai-message-action" type="button" data-ai-copy-message="${escapeHtml(message.id)}">${icon('copy')} Kopieren</button>`);
    if (currentNote()) {
      actions.push(`<button class="ai-message-action" type="button" data-ai-insert-message="${escapeHtml(message.id)}">${icon('insert')} In Notiz einfügen</button>`);
    }
  } else if (['missing-key', 'unauthorized', 'not-found', 'insufficient-balance'].includes(message.code)) {
    actions.push(`<button class="ai-message-action" type="button" data-ai-open-settings>${icon('settings')} Einstellungen öffnen</button>`);
  }
  return `<div class="ai-message is-assistant">
    <div class="ai-bubble${message.error ? ' is-error' : ''}">${escapeHtml(message.content)}</div>
    ${actions.length ? `<div class="ai-message-actions">${actions.join('')}</div>` : ''}
  </div>`;
}

function renderAiConversation() {
  updateModelLabels();
  const messages = getConversation();
  els.aiMessages.innerHTML = messages.length
    ? messages.map(aiMessageMarkup).join('')
    : aiWelcomeMarkup();
  updateAiControls();
  requestAnimationFrame(() => {
    els.aiMessages.scrollTop = els.aiMessages.scrollHeight;
  });
}

function removeAiMessage(messages, id) {
  const index = messages.findIndex((message) => message.id === id);
  if (index >= 0) messages.splice(index, 1);
}

function handleAiError(messages, loadingId, error) {
  removeAiMessage(messages, loadingId);
  let text = error instanceof AiError ? error.message : 'Etwas ist schiefgelaufen. Bitte versuche es erneut.';
  if (error?.code === 'aborted') text = 'Die Anfrage hat zu lange gedauert. Bitte versuche es erneut.';
  messages.push({
    id: uid(),
    role: 'assistant',
    content: text,
    error: true,
    code: error?.code || 'error',
  });
}

async function sendAiRequest(question, actionId = null) {
  if (aiPending) return;
  const note = currentNote();
  const key = aiConversationKey();
  const messages = getConversation(key);

  if (actionId) {
    const action = assistant.getQuickAction(actionId);
    if (!action) return;
    if (!note || !(note.plainText || '').trim()) {
      messages.push({
        id: uid(),
        role: 'assistant',
        content: 'Diese Notiz hat noch keinen Text. Schreibe zuerst ein paar Gedanken und versuche es dann erneut.',
        error: true,
        code: 'empty-note',
      });
      renderAiConversation();
      return;
    }
    if (!assistant.isConfigured()) {
      messages.push({
        id: uid(),
        role: 'assistant',
        content: 'Für Muzi AI brauchst du zuerst einen DeepSeek API-Key. Öffne die Einstellungen und hinterlege ihn – er bleibt lokal auf diesem Gerät.',
        error: true,
        code: 'missing-key',
      });
      renderAiConversation();
      return;
    }
  } else {
    if (!question.trim()) return;
    if (!assistant.isConfigured()) {
      messages.push({
        id: uid(),
        role: 'assistant',
        content: 'Für Muzi AI brauchst du zuerst einen DeepSeek API-Key. Öffne die Einstellungen und hinterlege ihn – er bleibt lokal auf diesem Gerät.',
        error: true,
        code: 'missing-key',
      });
      renderAiConversation();
      return;
    }
  }

  let history = [];
  if (!actionId) {
    history = messages
      .filter((message) => !message.loading && !message.error && typeof message.content === 'string' && message.content.trim())
      .map((message) => ({ role: message.role, content: message.content }));
    els.aiInput.value = '';
    autoGrowTextarea(els.aiInput);
    messages.push({ id: uid(), role: 'user', content: question.trim() });
  } else {
    const action = assistant.getQuickAction(actionId);
    messages.push({ id: uid(), role: 'user', content: action.label });
  }

  const loading = { id: uid(), role: 'assistant', loading: true };
  messages.push(loading);
  aiPending = true;
  aiController = new AbortController();
  updateAiControls();
  if (aiOpen) renderAiConversation();

  const timeout = window.setTimeout(() => aiController?.abort(), 90000);
  try {
    const result = actionId
      ? await assistant.runQuickAction(actionId, note, { signal: aiController.signal })
      : await assistant.chat({ question, note, history, signal: aiController.signal });
    removeAiMessage(messages, loading.id);
    messages.push({ id: uid(), role: 'assistant', content: result.text, actionId });
  } catch (error) {
    handleAiError(messages, loading.id, error);
  } finally {
    window.clearTimeout(timeout);
    aiPending = false;
    aiController = null;
    if (aiOpen) renderAiConversation();
    else updateAiControls();
  }
}

function insertTextIntoActiveNote(text) {
  const note = currentNote();
  if (!note) {
    showToast('Öffne zuerst eine Notiz, um die Antwort einzufügen.');
    return;
  }
  flushPendingSave();
  const container = document.createElement('div');
  container.innerHTML = sanitizeHtml(plainTextToHtml(text));
  const hasContent = normalizePlainText(els.editor.innerText).length > 0;
  if (hasContent) els.editor.appendChild(document.createElement('br'));
  while (container.firstChild) els.editor.appendChild(container.firstChild);
  els.editorPlaceholder.hidden = true;
  onEditorInput();
  els.editorScroll.scrollTop = els.editorScroll.scrollHeight;
  showToast('Antwort in die Notiz eingefügt.');
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('In die Zwischenablage kopiert.');
  } catch (error) {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    try {
      document.execCommand('copy');
      showToast('In die Zwischenablage kopiert.');
    } catch (fallbackError) {
      showToast('Kopieren war in diesem Browser nicht möglich.');
    }
    helper.remove();
  }
}

/* ================================================================
   App-Update
   ================================================================ */

function updaterCopy(state) {
  switch (state.status) {
    case 'unsupported':
      return {
        badge: 'Nicht verfügbar',
        text: 'Automatische Updates stehen in der installierten Web-App in einem aktuellen Browser zur Verfügung.',
        button: 'Nicht verfügbar',
      };
    case 'checking':
      return {
        badge: 'Prüft …',
        text: 'Suche nach einer neuen Version …',
        button: 'Suche läuft …',
      };
    case 'available':
      return {
        badge: 'Update bereit',
        text: state.error || (state.availableVersion
          ? `Version ${state.availableVersion} ist bereit. Deine Notizen bleiben erhalten.`
          : 'Eine neue Version ist bereit. Deine Notizen bleiben erhalten.'),
        button: 'Jetzt aktualisieren',
      };
    case 'applying':
      return {
        badge: 'Wird geladen',
        text: 'Die neue Version wird geladen. Deine Notizen sind gespeichert.',
        button: 'Wird geladen …',
      };
    case 'error':
      return {
        badge: 'Prüfung nicht möglich',
        text: state.error || 'Die Updateprüfung ist gerade nicht möglich.',
        button: 'Erneut prüfen',
      };
    default:
      return {
        badge: state.lastCheckFailed ? 'Nicht erreichbar' : 'Aktuell',
        text: state.lastCheckFailed
          ? 'Die letzte Prüfung war nicht möglich. Du kannst es erneut versuchen.'
          : 'Du bist auf dem neuesten Stand.',
        button: 'Nach Updates suchen',
      };
  }
}

function renderUpdaterUi(state = latestUpdateState) {
  latestUpdateState = state;
  const copy = updaterCopy(state);
  els.currentVersionLabel.textContent = state.currentVersion;
  els.updateStatusBadge.dataset.status = state.status;
  els.updateStatusBadgeText.textContent = copy.badge;
  els.updateStatusText.textContent = copy.text;
  els.updateLastChecked.textContent = state.lastCheckedAt
    ? `Zuletzt geprüft: ${formatListDate(state.lastCheckedAt)}`
    : 'Zuletzt geprüft: noch nicht.';

  const checkEnabled = ['idle', 'error', 'available'].includes(state.status);
  els.checkUpdateBtn.disabled = !checkEnabled;
  els.checkUpdateBtn.textContent = copy.button;
  els.checkUpdateBtn.classList.toggle('is-ready', state.status === 'available');

  const notes = state.status === 'available' ? state.releaseNotes : [];
  els.updateReleaseNotes.hidden = notes.length === 0;
  els.updateReleaseNotes.innerHTML = notes.map((note) => `<li>${escapeHtml(note)}</li>`).join('');

  const showBanner = state.status === 'available' && !updateDismissed;
  els.updateBanner.hidden = !showBanner;
  if (showBanner) {
    els.updateBannerText.textContent = state.error || (state.availableVersion
      ? `Version ${state.availableVersion} ist bereit. Deine Notizen bleiben erhalten.`
      : 'Ein Update ist bereit. Deine Notizen bleiben erhalten.');
  }
}

function handleUpdaterState(state) {
  const becameAvailable = state.status === 'available' && previousUpdateStatus !== 'available';
  if (becameAvailable) updateDismissed = false;
  previousUpdateStatus = state.status;
  latestUpdateState = state;
  renderUpdaterUi(state);
}

function applyAvailableUpdate() {
  if (latestUpdateState.status !== 'available') return;
  flushPendingSave();
  store.updateUi({ view: activeView, activeTag, activeNoteId, sidebarCollapsed });
  updater.applyUpdate();
}

function initUpdater() {
  updater.subscribe(handleUpdaterState);
  void updater.init();
}

/* ================================================================
   Event-Verdrahtung
   ================================================================ */

function bindEvents() {
  els.searchInput.addEventListener('input', () => {
    flushPendingSave();
    searchQuery = els.searchInput.value;
    updateSearchClear();
    reconcileActiveNote();
    renderAll();
  });

  els.searchClearBtn.addEventListener('click', () => {
    if (!searchQuery) return;
    flushPendingSave();
    setSearchQuery('');
    reconcileActiveNote();
    renderAll();
    els.searchInput.focus();
  });

  for (const item of navItems) {
    item.addEventListener('click', () => {
      const view = item.dataset.view;
      if (!VIEW_META[view]) return;
      if (view === activeView && !activeTag && !searchQuery) return;
      flushPendingSave();
      activeView = view;
      activeTag = null;
      store.setView(view);
      setSearchQuery('');
      reconcileActiveNote();
      renderAll();
    });
  }

  els.sidebarTags.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-tag]') : null;
    if (!button) return;
    const tag = button.dataset.tag || '';
    if (!tag) return;
    flushPendingSave();
    activeView = 'tags';
    activeTag = tag;
    store.selectTag(tag);
    setSearchQuery('');
    reconcileActiveNote();
    renderAll();
  });

  els.notesList.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const card = target.closest('[data-note-id]');
    if (card) selectNote(card.dataset.noteId);
  });

  els.newNoteSidebarBtn.addEventListener('click', createNote);
  els.newNoteEmptyBtn.addEventListener('click', createNote);

  els.collapseSidebarBtn.addEventListener('click', () => {
    sidebarCollapsed = true;
    store.updateUi({ sidebarCollapsed });
    applyShellClasses();
  });

  els.showSidebarBtn.addEventListener('click', showSidebar);
  els.showSidebarFromEditorBtn.addEventListener('click', showSidebar);
  els.focusBtn.addEventListener('click', toggleFocus);

  els.noteTitle.addEventListener('input', onTitleInput);
  els.noteTitle.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    els.editor.focus();
  });

  els.editor.addEventListener('input', onEditorInput);
  els.editor.addEventListener('paste', (event) => {
    const text = event.clipboardData?.getData('text/plain');
    if (typeof text !== 'string') return;
    event.preventDefault();
    document.execCommand('insertText', false, text);
    onEditorInput();
  });
  els.editor.addEventListener('drop', (event) => event.preventDefault());
  els.editor.addEventListener('blur', flushPendingSave);

  for (const button of toolbarButtons) {
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', () => applyFormat(button));
  }

  els.pinBtn.addEventListener('click', togglePin);
  els.deleteNoteBtn.addEventListener('click', requestDeleteActiveNote);

  els.addTagBtn.addEventListener('click', showTagInput);
  els.tagInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitTagInput();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      hideTagInput();
      els.addTagBtn.focus();
    }
  });
  els.tagInput.addEventListener('blur', () => {
    if (els.tagInput.value.trim()) commitTagInput();
    else hideTagInput();
  });
  els.noteTags.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-remove-tag]') : null;
    if (!button) return;
    removeTag(button.dataset.removeTag || '');
  });

  // Einstellungen
  els.openSettingsBtn.addEventListener('click', openSettings);
  els.settingsCloseBtn.addEventListener('click', closeSettings);
  els.settingsCancelBtn.addEventListener('click', closeSettings);
  els.settingsSaveBtn.addEventListener('click', saveSettings);
  els.settingsOverlay.addEventListener('mousedown', (event) => {
    if (event.target === els.settingsOverlay) closeSettings();
  });
  els.toggleKeyBtn.addEventListener('click', () => {
    const show = els.apiKeyInput.type === 'password';
    els.apiKeyInput.type = show ? 'text' : 'password';
    const toggleIcon = els.toggleKeyBtn.querySelector('.icon');
    if (toggleIcon) toggleIcon.innerHTML = icon(show ? 'eye-off' : 'eye');
    els.toggleKeyBtn.title = show ? 'Key verbergen' : 'Key anzeigen';
    els.toggleKeyBtn.setAttribute('aria-label', show ? 'Key verbergen' : 'Key anzeigen');
  });
  els.exportBtn.addEventListener('click', exportBackup);
  els.importBtn.addEventListener('click', () => els.importFileInput.click());
  els.importFileInput.addEventListener('change', async () => {
    const file = els.importFileInput.files?.[0];
    if (file) await importBackupFromFile(file);
    els.importFileInput.value = '';
  });
  els.resetDataBtn.addEventListener('click', requestResetData);
  els.checkUpdateBtn.addEventListener('click', () => {
    if (latestUpdateState.status === 'available') {
      applyAvailableUpdate();
      return;
    }
    if (latestUpdateState.status === 'error') updater.retry();
    else if (latestUpdateState.status === 'idle') updater.checkForUpdate({ manual: true });
  });
  els.updateBannerApplyBtn.addEventListener('click', applyAvailableUpdate);
  els.updateBannerLaterBtn.addEventListener('click', () => {
    updateDismissed = true;
    renderUpdaterUi(latestUpdateState);
  });

  // Bestätigungsdialog
  els.confirmCancelBtn.addEventListener('click', () => closeConfirm());
  els.confirmOkBtn.addEventListener('click', () => {
    const callback = confirmCallback;
    closeConfirm({ restoreFocus: false });
    if (callback) callback();
  });
  els.confirmOverlay.addEventListener('mousedown', (event) => {
    if (event.target === els.confirmOverlay) closeConfirm();
  });

  // AI-Kugel und Chat
  els.aiOrb.addEventListener('click', () => (aiOpen ? closeAiPanel() : openAiPanel()));
  els.aiCloseBtn.addEventListener('click', closeAiPanel);
  els.aiInput.addEventListener('input', () => {
    autoGrowTextarea(els.aiInput);
    updateAiControls();
  });
  els.aiInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!els.aiSendBtn.disabled) sendAiRequest(els.aiInput.value, null);
    }
  });
  els.aiForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = els.aiInput.value.trim();
    if (text && !aiPending) sendAiRequest(text, null);
  });
  for (const button of quickActionButtons) {
    button.addEventListener('click', () => sendAiRequest('', button.dataset.aiAction));
  }
  els.aiMessages.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-ai-open-settings]')) {
      closeAiPanel();
      openSettings();
      return;
    }
    const copyButton = target.closest('[data-ai-copy-message]');
    if (copyButton) {
      const message = findAiMessage(copyButton.dataset.aiCopyMessage);
      if (message) copyToClipboard(message.content);
      return;
    }
    const insertButton = target.closest('[data-ai-insert-message]');
    if (insertButton) {
      const message = findAiMessage(insertButton.dataset.aiInsertMessage);
      if (message) insertTextIntoActiveNote(message.content);
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (!aiOpen) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && (target.closest('#aiPanel') || target.closest('#aiOrb'))) return;
    if (els.settingsOverlay.hidden === false) return;
    closeAiPanel();
  });

  document.addEventListener('keydown', (event) => {
    const key = event.key;
    const mod = event.ctrlKey || event.metaKey;

    if (key === 'Escape') {
      if (!els.confirmOverlay.hidden) {
        event.preventDefault();
        closeConfirm();
        return;
      }
      if (!els.settingsOverlay.hidden) {
        event.preventDefault();
        closeSettings();
        return;
      }
      if (aiOpen) {
        event.preventDefault();
        closeAiPanel();
        return;
      }
      if (els.tagInput.hidden === false) {
        event.preventDefault();
        hideTagInput();
        els.addTagBtn.focus();
        return;
      }
      if (document.activeElement === els.searchInput && els.searchInput.value) {
        event.preventDefault();
        flushPendingSave();
        setSearchQuery('');
        reconcileActiveNote();
        renderAll();
        return;
      }
      if (focusMode) {
        event.preventDefault();
        toggleFocus();
        return;
      }
      return;
    }

    if (!els.confirmOverlay.hidden || !els.settingsOverlay.hidden) return;
    if (mod && !event.shiftKey && !event.altKey) {
      const lower = key.toLowerCase();
      if (lower === 'n') {
        event.preventDefault();
        createNote();
        return;
      }
      if (lower === 'f') {
        event.preventDefault();
        focusSearch();
        return;
      }
      if (lower === 's') {
        event.preventDefault();
        flushPendingSave();
        if (currentNote()) {
          setSaveState('saved');
          showToast('Alles lokal gespeichert.');
        }
        return;
      }
    }
    if (mod && event.shiftKey && !event.altKey && key.toLowerCase() === 'f') {
      event.preventDefault();
      toggleFocus();
    }
  });

  window.addEventListener('beforeunload', () => {
    flushPendingSave();
    store.updateUi({ view: activeView, activeTag, activeNoteId, sidebarCollapsed });
  });
}

/* ================================================================
   Start
   ================================================================ */

function start() {
  if (activeView !== 'tags') activeTag = null;
  updateSearchClear();
  reconcileActiveNote();
  applyShellClasses();
  updateFocusUi();
  updateModelLabels();
  renderAll();
  bindEvents();
  initUpdater();

  if (store.warning) showToast(store.warning, 6000);
  else if (!store.storageAvailable) showToast('Der lokale Speicher ist nicht verfügbar. Änderungen bleiben möglicherweise nicht erhalten.', 6000);
}

start();
