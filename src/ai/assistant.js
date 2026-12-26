import { QUICK_ACTIONS } from '../config.js';
import { AiError, DeepSeekProvider, modelDisplayName } from './deepseek.js';

const MAX_NOTE_CHARS = 12000;

const SYSTEM_PROMPT = [
  'Du bist Muzi AI, ein ruhiger, präziser Schreib- und Denkassistent in der Notizen-App „Muzi Notes“.',
  'Antworte standardmäßig auf Deutsch, klar, freundlich und ohne unnötige Einleitungen.',
  'Wenn ein Notizkontext mitgegeben wird, beziehe dich ausschließlich auf dessen Inhalt und erfinde keine Fakten.',
  'Formatierungsausgaben wie Stichpunkte oder Überschriften bleiben schlicht und gut lesbar.',
].join(' ');

function noteContext(note) {
  if (!note) return 'Gerade ist keine Notiz geöffnet.';
  const title = note.title?.trim() || 'Ohne Titel';
  const tags = note.tags?.length ? note.tags.join(', ') : 'keine';
  const body = (note.plainText || '').trim();
  const clipped = body.length > MAX_NOTE_CHARS ? `${body.slice(0, MAX_NOTE_CHARS)}\n\n[… Notiz für die Anfrage gekürzt …]` : body;
  return [
    `Titel: ${title}`,
    `Tags: ${tags}`,
    body ? `Inhalt:\n${clipped}` : 'Die Notiz hat noch keinen Text.',
  ].join('\n');
}

export class MuziAssistant {
  constructor(getSettings) {
    this.getSettings = getSettings;
  }

  createProvider() {
    const settings = this.getSettings();
    return new DeepSeekProvider({
      apiKey: settings?.apiKey,
      baseUrl: settings?.baseUrl,
      model: settings?.model,
    });
  }

  get displayName() {
    const settings = this.getSettings();
    return modelDisplayName(settings?.model);
  }

  isConfigured() {
    return this.createProvider().isConfigured();
  }

  getQuickActions() {
    return QUICK_ACTIONS;
  }

  getQuickAction(id) {
    return QUICK_ACTIONS.find((action) => action.id === id) || null;
  }

  async runQuickAction(actionId, note, { signal } = {}) {
    const action = this.getQuickAction(actionId);
    if (!action) throw new AiError('Diese Aktion ist nicht verfügbar.', { code: 'unknown-action' });
    const text = (note?.plainText || '').trim();
    if (!text) {
      throw new AiError('Diese Notiz hat noch keinen Text. Schreibe zuerst ein paar Gedanken und versuche es dann erneut.', { code: 'empty-note' });
    }
    const provider = this.createProvider();
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `${action.prompt}\n\n--- Notiz ---\n${noteContext(note)}` },
    ];
    const result = await provider.complete(messages, { signal, temperature: 0.25, maxTokens: 1200 });
    return { ...result, actionId };
  }

  async chat({ question, note, history = [], signal } = {}) {
    const cleanQuestion = String(question || '').trim();
    if (!cleanQuestion) throw new AiError('Schreibe zuerst eine Frage oder einen Auftrag.', { code: 'empty-question' });
    const provider = this.createProvider();
    const recentHistory = Array.isArray(history)
      ? history.filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string').slice(-10)
      : [];
    const messages = [
      { role: 'system', content: `${SYSTEM_PROMPT}\n\nKontext der aktuell geöffneten Notiz:\n${noteContext(note)}` },
      ...recentHistory.map((item) => ({ role: item.role, content: item.content })),
      { role: 'user', content: cleanQuestion },
    ];
    return provider.complete(messages, { signal, temperature: 0.45, maxTokens: 1400 });
  }
}
