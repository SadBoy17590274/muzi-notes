import {
  APP_VERSION,
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  VIEW_META,
  createWelcomeNote,
} from './config.js';
import { isToday, normalizeForSearch, nowIso, sanitizeTag, uid } from './utils.js';

function safeString(value, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function normalizeNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const created = safeString(raw.createdAt, nowIso());
  const updated = safeString(raw.updatedAt, created);
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map(sanitizeTag).filter(Boolean)
    : [];
  return {
    id: safeString(raw.id) || uid(),
    title: safeString(raw.title, ''),
    html: safeString(raw.html, ''),
    plainText: safeString(raw.plainText, ''),
    createdAt: created,
    updatedAt: updated,
    pinned: raw.pinned === true,
    tags: [...new Map(tags.map((tag) => [tag.toLocaleLowerCase('de-DE'), tag])).values()],
  };
}

function normalizeSettings(raw) {
  const base = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return base;
  return {
    apiKey: typeof raw.apiKey === 'string' ? raw.apiKey.trim() : base.apiKey,
    baseUrl: typeof raw.baseUrl === 'string' && raw.baseUrl.trim() ? raw.baseUrl.trim() : base.baseUrl,
    model: typeof raw.model === 'string' && raw.model.trim() ? raw.model.trim() : base.model,
  };
}

function normalizeUi(raw) {
  const view = raw && typeof raw.view === 'string' && VIEW_META[raw.view] ? raw.view : 'all';
  return {
    view,
    activeTag: raw && typeof raw.activeTag === 'string' && raw.activeTag.trim() ? raw.activeTag.trim() : null,
    activeNoteId: raw && typeof raw.activeNoteId === 'string' ? raw.activeNoteId : null,
    sidebarCollapsed: raw?.sidebarCollapsed === true,
  };
}

export class MuziStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.notes = [];
    this.settings = { ...DEFAULT_SETTINGS };
    this.ui = normalizeUi(null);
    this.storageAvailable = true;
    this.lastSavedAt = null;
    this.warning = null;
  }

  init() {
    const rawNotes = this.read(STORAGE_KEYS.notes);
    if (rawNotes === null) {
      this.notes = [createWelcomeNote()];
      this.saveNotes();
    } else {
      const list = Array.isArray(rawNotes) ? rawNotes : [];
      this.notes = list.map(normalizeNote).filter(Boolean);
      // Falls der Speicher beschädigt war, bleibt die App benutzbar.
      if (!Array.isArray(rawNotes)) this.warning = 'Die lokalen Notizen konnten nicht gelesen werden. Muzi Notes beginnt mit einer frischen Sammlung.';
    }

    const rawSettings = this.read(STORAGE_KEYS.settings);
    this.settings = normalizeSettings(rawSettings);
    const rawUi = this.read(STORAGE_KEYS.ui);
    this.ui = normalizeUi(rawUi);

    if (this.ui.activeTag && !this.getAllTags().some((tag) => tag.toLocaleLowerCase('de-DE') === this.ui.activeTag.toLocaleLowerCase('de-DE'))) {
      this.ui.activeTag = null;
    }
    if (this.ui.activeNoteId && !this.notes.some((note) => note.id === this.ui.activeNoteId)) {
      this.ui.activeNoteId = null;
    }
    return this;
  }

  read(key) {
    if (!this.storage) {
      this.storageAvailable = false;
      return null;
    }
    let raw;
    try {
      raw = this.storage.getItem(key);
    } catch (error) {
      this.storageAvailable = false;
      return null;
    }
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch (error) {
      this.warning = 'Eine lokale Datei im Speicher war nicht lesbar. Muzi Notes beginnt mit einer frischen Sammlung.';
      return null;
    }
  }

  write(key, value) {
    if (!this.storage) {
      this.storageAvailable = false;
      return false;
    }
    try {
      this.storage.setItem(key, JSON.stringify(value));
      this.storageAvailable = true;
      return true;
    } catch (error) {
      this.storageAvailable = false;
      this.warning = 'Der lokale Speicher ist gerade nicht erreichbar. Deine Änderungen bleiben nur bis zum Schließen erhalten.';
      return false;
    }
  }

  saveNotes() {
    const ok = this.write(STORAGE_KEYS.notes, this.notes);
    if (ok) this.lastSavedAt = nowIso();
    return ok;
  }

  saveSettings() {
    return this.write(STORAGE_KEYS.settings, this.settings);
  }

  saveUi() {
    return this.write(STORAGE_KEYS.ui, this.ui);
  }

  touchSaved() {
    this.lastSavedAt = nowIso();
  }

  getNote(id) {
    return this.notes.find((note) => note.id === id) || null;
  }

  createNote({ title = '', html = '', plainText = '', tags = [] } = {}) {
    const timestamp = nowIso();
    const note = {
      id: uid(),
      title,
      html,
      plainText,
      createdAt: timestamp,
      updatedAt: timestamp,
      pinned: false,
      tags: [...new Map((Array.isArray(tags) ? tags : []).map(sanitizeTag).filter(Boolean).map((tag) => [tag.toLocaleLowerCase('de-DE'), tag])).values()],
    };
    this.notes.unshift(note);
    this.saveNotes();
    return note;
  }

  updateNote(id, patch, { touch = true, save = true } = {}) {
    const note = this.getNote(id);
    if (!note) return null;
    if (typeof patch.title === 'string') note.title = patch.title;
    if (typeof patch.html === 'string') note.html = patch.html;
    if (typeof patch.plainText === 'string') note.plainText = patch.plainText;
    if (typeof patch.pinned === 'boolean') note.pinned = patch.pinned;
    if (Array.isArray(patch.tags)) note.tags = patch.tags;
    if (touch) note.updatedAt = nowIso();
    if (save) this.saveNotes();
    return note;
  }

  deleteNote(id) {
    const index = this.notes.findIndex((note) => note.id === id);
    if (index < 0) return false;
    this.notes.splice(index, 1);
    this.saveNotes();
    if (this.ui.activeNoteId === id) this.ui.activeNoteId = null;
    this.saveUi();
    return true;
  }

  updateSettings(patch) {
    this.settings = normalizeSettings({ ...this.settings, ...patch });
    this.saveSettings();
    return this.settings;
  }

  setView(view) {
    if (!VIEW_META[view]) return;
    this.ui.view = view;
    this.ui.activeTag = null;
    this.saveUi();
  }

  selectTag(tag) {
    const clean = sanitizeTag(tag);
    if (!clean) return;
    this.ui.view = 'tags';
    this.ui.activeTag = clean;
    this.saveUi();
  }

  updateUi(patch) {
    this.ui = { ...this.ui, ...patch };
    this.saveUi();
    return this.ui;
  }

  getAllTags() {
    const map = new Map();
    for (const note of this.notes) {
      for (const tag of note.tags) {
        const key = tag.toLocaleLowerCase('de-DE');
        map.set(key, map.get(key) || tag);
      }
    }
    return [...map.values()].sort((a, b) => a.localeCompare(b, 'de-DE'));
  }

  getTagCounts() {
    const counts = new Map();
    for (const note of this.notes) {
      for (const tag of note.tags) {
        const key = tag.toLocaleLowerCase('de-DE');
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    return this.getAllTags().map((tag) => ({ tag, count: counts.get(tag.toLocaleLowerCase('de-DE')) || 0 }));
  }

  getCounts() {
    return {
      inbox: this.notes.filter((note) => note.tags.length === 0).length,
      today: this.notes.filter((note) => isToday(note.updatedAt)).length,
      all: this.notes.length,
      pinned: this.notes.filter((note) => note.pinned).length,
      tags: this.notes.filter((note) => note.tags.length > 0).length,
    };
  }

  filterNotes({ view = 'all', tag = null, query = '' } = {}) {
    const needle = normalizeForSearch(query.trim());
    const selectedTag = tag ? normalizeForSearch(tag) : '';
    let result = this.notes.filter((note) => {
      if (view === 'inbox' && note.tags.length !== 0) return false;
      if (view === 'today' && !isToday(note.updatedAt)) return false;
      if (view === 'pinned' && !note.pinned) return false;
      if (view === 'tags' && note.tags.length === 0) return false;
      return true;
    });

    if (tag) {
      result = result.filter((note) => note.tags.some((item) => normalizeForSearch(item) === selectedTag));
    }
    if (needle) {
      result = result.filter((note) => {
        const haystack = normalizeForSearch(`${note.title} ${note.plainText} ${note.tags.join(' ')}`);
        return haystack.includes(needle);
      });
    }

    return result.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }

  removeNoteFromUi() {
    if (this.ui.activeNoteId) this.ui.activeNoteId = null;
    this.saveUi();
  }

  getUsedBytes() {
    try {
      const payload = JSON.stringify({ notes: this.notes, settings: this.settings });
      return new Blob([payload]).size;
    } catch (error) {
      return 0;
    }
  }

  makeBackup() {
    return {
      app: 'Muzi Notes',
      version: APP_VERSION,
      exportedAt: nowIso(),
      notes: this.notes.map((note) => ({
        id: note.id,
        title: note.title,
        html: note.html,
        plainText: note.plainText,
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
        pinned: note.pinned,
        tags: [...note.tags],
      })),
      preferences: {
        baseUrl: this.settings.baseUrl,
        model: this.settings.model,
      },
    };
  }

  importNotes(rawNotes) {
    if (!Array.isArray(rawNotes)) return 0;
    let imported = 0;
    for (const raw of rawNotes) {
      const normalized = normalizeNote(raw);
      if (!normalized) continue;
      const existing = this.getNote(normalized.id);
      if (existing) {
        if (new Date(normalized.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
          Object.assign(existing, normalized);
          imported++;
        }
      } else {
        this.notes.push(normalized);
        imported++;
      }
    }
    if (imported > 0) this.saveNotes();
    return imported;
  }

  resetAll() {
    try {
      if (this.storage) {
        this.storage.removeItem(STORAGE_KEYS.notes);
        this.storage.removeItem(STORAGE_KEYS.settings);
        this.storage.removeItem(STORAGE_KEYS.ui);
      }
    } catch (error) {
      // Der anschließende Speicherversuch meldet einen eventuellen Fehler.
    }
    this.settings = { ...DEFAULT_SETTINGS };
    this.ui = normalizeUi(null);
    this.notes = [createWelcomeNote()];
    this.saveNotes();
    this.saveSettings();
    this.saveUi();
    return this.notes[0];
  }
}
