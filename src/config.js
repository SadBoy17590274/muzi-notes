export const APP_NAME = 'Muzi Notes';
export const APP_VERSION = '1.0.0';

export const STORAGE_KEYS = Object.freeze({
  notes: 'muzi-notes:v1:notes',
  settings: 'muzi-notes:v1:settings',
  ui: 'muzi-notes:v1:ui',
});

export const DEFAULT_SETTINGS = Object.freeze({
  apiKey: '',
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-flash',
});

export const VIEW_META = Object.freeze({
  inbox: {
    label: 'Inbox',
    title: 'Inbox',
    subtitle: 'Gedanken, die noch keinem Tag folgen.',
    eyebrow: 'UNGEFILTERT',
  },
  today: {
    label: 'Heute',
    title: 'Heute',
    subtitle: 'Was dich heute beschäftigt hat.',
    eyebrow: 'DEIN TAG',
  },
  all: {
    label: 'Alle Notizen',
    title: 'Alle Notizen',
    subtitle: 'Alles, was du festhalten möchtest.',
    eyebrow: 'DEIN RAUM',
  },
  pinned: {
    label: 'Angeheftet',
    title: 'Angeheftet',
    subtitle: 'Die Gedanken, die immer griffbereit sein sollen.',
    eyebrow: 'FÜR SPÄTER',
  },
  tags: {
    label: 'Tags',
    title: 'Mit Tags',
    subtitle: 'Notizen, die du mit einem Tag sortiert hast.',
    eyebrow: 'SORTIERT',
  },
});

export const QUICK_ACTIONS = Object.freeze([
  {
    id: 'summarize',
    label: 'Zusammenfassen',
    description: 'Das Wichtigste in wenigen Sätzen.',
    prompt:
      'Fasse den Inhalt dieser Notiz auf Deutsch in zwei bis vier prägnanten Sätzen zusammen. Behalte die Kernaussagen und den Ton bei. Gib nur die Zusammenfassung zurück.',
  },
  {
    id: 'bullets',
    label: 'Stichpunkte',
    description: 'Gedanken klar und knapp geordnet.',
    prompt:
      'Wandle den Inhalt dieser Notiz auf Deutsch in klare, knappe Stichpunkte um. Gruppiere zusammengehörige Gedanken sinnvoll und erfinde nichts hinzu. Gib nur die Stichpunkte zurück.',
  },
  {
    id: 'polish',
    label: 'Text glätten',
    description: 'Besser lesbar, ohne den Inhalt zu verändern.',
    prompt:
      'Glätte den folgenden Notiztext auf Deutsch: Verbessere Rechtschreibung, Grammatik und Lesefluss, ohne Inhalt, Bedeutung oder Ton wesentlich zu verändern. Behalte Absätze bei und gib nur den überarbeiteten Text zurück.',
  },
]);

export const DEFAULT_MODEL_ID = 'deepseek-flash';
export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com';
export const MODEL_DISPLAY_NAME = 'DeepSeek 4.1 Flash (1214)';

export function createWelcomeNote(now = new Date()) {
  const timestamp = now.toISOString();
  return {
    id: 'welcome-to-muzi-notes',
    title: 'Willkommen bei Muzi Notes',
    html: [
      '<h2>Dein ruhiger Ort für Gedanken</h2>',
      '<p>Muzi Notes ist dein lokaler Rückzugsort zum Schreiben. Alles, was du hier festhältst, wird automatisch auf diesem Gerät gespeichert.</p>',
      '<ul>',
      '<li><strong>Schreib los:</strong> Wähle oben einen Titel und beginne im Textfeld. Deine Änderungen werden automatisch gesichert.</li>',
      '<li><strong>Finde dich zurecht:</strong> Nutze die Sidebar für Inbox, Heute, angeheftete Notizen und Tags – oder die runde Suche.</li>',
      '<li><strong>Bleib fokussiert:</strong> Mit dem Fokus-Button oder Strg+Umschalt+F blendest du alles außer dem Editor aus.</li>',
      '<li><strong>Frag Muzi:</strong> Die schwebende Kugel unten rechts öffnet deine KI für Zusammenfassungen, Stichpunkte und freie Fragen.</li>',
      '</ul>',
      '<blockquote>Für die KI verbindest du in den Einstellungen deinen DeepSeek API-Key. Er bleibt lokal gespeichert.</blockquote>',
      '<p>Viel Freude beim Denken und Sortieren.</p>',
    ].join(''),
    plainText:
      'Dein ruhiger Ort für Gedanken Muzi Notes ist dein lokaler Rückzugsort zum Schreiben. Alles, was du hier festhältst, wird automatisch auf diesem Gerät gespeichert. Schreib los: Wähle oben einen Titel und beginne im Textfeld. Deine Änderungen werden automatisch gesichert. Finde dich zurecht: Nutze die Sidebar für Inbox, Heute, angeheftete Notizen und Tags – oder die runde Suche. Bleib fokussiert: Mit dem Fokus-Button oder Strg+Umschalt+F blendest du alles außer dem Editor aus. Frag Muzi: Die schwebende Kugel unten rechts öffnet deine KI für Zusammenfassungen, Stichpunkte und freie Fragen. Für die KI verbindest du in den Einstellungen deinen DeepSeek API-Key. Er bleibt lokal gespeichert. Viel Freude beim Denken und Sortieren.',
    createdAt: timestamp,
    updatedAt: timestamp,
    pinned: true,
    tags: ['Willkommen', 'Muzi'],
  };
}
