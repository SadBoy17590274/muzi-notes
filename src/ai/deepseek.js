import {
  DEEPSEEK_BASE_URL,
  DEFAULT_MODEL_ID,
  MODEL_DISPLAY_NAME,
} from '../config.js';
import { normalizeBaseUrl } from '../utils.js';

export class AiError extends Error {
  constructor(message, { code = 'ai-error', status = 0, retryable = false, cause = null } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'AiError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function modelDisplayName(model) {
  const id = String(model || DEFAULT_MODEL_ID).trim();
  return id === DEFAULT_MODEL_ID ? MODEL_DISPLAY_NAME : id;
}

function chatEndpoint(baseUrl) {
  const normalized = normalizeBaseUrl(baseUrl);
  if (/\/chat\/completions\/?$/i.test(normalized)) return normalized;
  return `${normalized}/chat/completions`;
}

function serverMessage(text) {
  if (!text) return '';
  try {
    const parsed = JSON.parse(text);
    const message = parsed?.error?.message ?? parsed?.message;
    if (typeof message === 'string') return message.trim().slice(0, 220);
  } catch (error) {
    // Kein JSON: Der Text wird unten gekürzt ausgegeben.
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, 220);
}

/**
 * Schlanke OpenAI-kompatible Chat-Anbindung. Der Rest der App kennt nur
 * `complete(messages)`, sodass Modell oder Provider leicht getauscht werden können.
 */
export class DeepSeekProvider {
  constructor({ apiKey = '', baseUrl = DEEPSEEK_BASE_URL, model = DEFAULT_MODEL_ID, fetchImpl = globalThis.fetch } = {}) {
    this.apiKey = String(apiKey || '').trim();
    this.baseUrl = normalizeBaseUrl(baseUrl || DEEPSEEK_BASE_URL);
    this.model = String(model || DEFAULT_MODEL_ID).trim() || DEFAULT_MODEL_ID;
    this.fetchImpl = fetchImpl;
  }

  get displayName() {
    return modelDisplayName(this.model);
  }

  isConfigured() {
    return this.apiKey.length > 0;
  }

  async complete(messages, { signal, temperature = 0.4, maxTokens = 1200 } = {}) {
    if (!this.isConfigured()) {
      throw new AiError('Für Muzi AI brauchst du zuerst einen API-Key in den Einstellungen.', { code: 'missing-key' });
    }
    if (typeof this.fetchImpl !== 'function') {
      throw new AiError('Dieser Browser unterstützt keine Netzwerkanfragen für die KI.', { code: 'unsupported' });
    }

    const endpoint = chatEndpoint(this.baseUrl);
    const isOfficialDeepSeek = (() => {
      try {
        return new URL(endpoint).hostname === 'api.deepseek.com';
      } catch (error) {
        return false;
      }
    })();

    const payload = {
      model: this.model,
      messages,
      stream: false,
      max_tokens: maxTokens,
    };
    if (isOfficialDeepSeek) {
      payload.thinking = { type: 'disabled' };
      payload.temperature = temperature;
    }

    let response;
    try {
      response = await this.fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal,
      });
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new AiError('Die Anfrage wurde abgebrochen.', { code: 'aborted', cause: error });
      }
      throw new AiError('Ich konnte DeepSeek gerade nicht erreichen. Prüfe deine Internetverbindung und versuche es erneut.', { code: 'network', retryable: true, cause: error });
    }

    if (!response.ok) {
      const rawText = await response.text().catch(() => '');
      const detail = serverMessage(rawText);
      let message = 'Die KI-Anfrage ist fehlgeschlagen.';
      let code = 'http-error';
      if (response.status === 401) {
        message = 'Der API-Key wurde nicht akzeptiert. Prüfe den Key in den Einstellungen.';
        code = 'unauthorized';
      } else if (response.status === 402) {
        message = 'Für diesen API-Key ist kein Guthaben verfügbar. Bitte prüfe dein DeepSeek-Konto.';
        code = 'insufficient-balance';
      } else if (response.status === 429) {
        message = 'Zu viele Anfragen auf einmal. Warte bitte einen Moment und versuche es dann erneut.';
        code = 'rate-limit';
      } else if (response.status >= 500) {
        message = 'DeepSeek ist gerade nicht erreichbar. Bitte versuche es in einem Augenblick erneut.';
        code = 'server';
      } else if (response.status === 404) {
        message = 'Der konfigurierte API-Endpunkt wurde nicht gefunden. Prüfe die Basis-URL in den Einstellungen.';
        code = 'not-found';
      } else if (response.status === 400) {
        message = 'Die Anfrage wurde von DeepSeek nicht angenommen.';
        code = 'bad-request';
      }
      if (detail && response.status === 400) message += ` ${detail}`;
      throw new AiError(message, { code, status: response.status, retryable: response.status === 429 || response.status >= 500 });
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      throw new AiError('Die Antwort von DeepSeek war nicht lesbar. Bitte versuche es erneut.', { code: 'bad-response', retryable: true, cause: error });
    }

    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) {
      throw new AiError('Die KI hat keine Antwort geliefert. Versuche es bitte noch einmal.', { code: 'empty-response', retryable: true });
    }

    return {
      text: text.trim(),
      model: data?.model || this.model,
      usage: data?.usage || null,
    };
  }
}
