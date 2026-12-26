import { APP_VERSION } from './config.js';

const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const MIN_CHECK_GAP_MS = 5 * 60 * 1000;

function createInitialState(currentVersion) {
  return {
    status: 'idle',
    currentVersion,
    availableVersion: null,
    releaseNotes: [],
    lastCheckedAt: null,
    lastCheckFailed: false,
    error: null,
  };
}

/**
 * Hält die installierte PWA aktuell.
 *
 * Der Service Worker lädt neue Dateien automatisch im Hintergrund herunter.
 * Diese Klasse beobachtet die Registrierung, meldet eine neue Bereitstellung
 * über einen schmalen Status und lädt die App erst auf Wunsch neu. Vorher
 * speichert die Oberfläche ausstehende Notizänderungen.
 */
export class AppUpdater {
  constructor({
    currentVersion = APP_VERSION,
    registerUrl = './sw.js',
    versionUrl = './version.json',
    intervalMs = CHECK_INTERVAL_MS,
    minGapMs = MIN_CHECK_GAP_MS,
    fetchImpl = (...args) => fetch(...args),
    serviceWorkerContainer = globalThis.navigator?.serviceWorker,
    locationImpl = globalThis.location,
    documentImpl = globalThis.document,
    windowImpl = globalThis.window,
  } = {}) {
    this.currentVersion = currentVersion;
    this.registerUrl = registerUrl;
    this.versionUrl = versionUrl;
    this.intervalMs = intervalMs;
    this.minGapMs = minGapMs;
    this.fetchImpl = fetchImpl;
    this.serviceWorker = serviceWorkerContainer;
    this.locationImpl = locationImpl;
    this.documentImpl = documentImpl;
    this.windowImpl = windowImpl;

    this.state = createInitialState(currentVersion);
    this.listeners = new Set();
    this.registration = null;
    this.availableWorker = null;
    this.observedWorkers = new WeakSet();
    this.initialized = false;
    this.initializing = false;
    this.checkInFlight = false;
    this.manualInFlight = false;
    this.updateDetected = false;
    this.reloadRequested = false;
    this.reloading = false;
    this.hadControllerAtInit = false;
    this.globalListenersBound = false;
    this.lastCheckStartedAt = 0;
    this.intervalId = null;
    this.applyTimer = null;

    this.handleVisibility = this.handleVisibility.bind(this);
    this.handleOnline = this.handleOnline.bind(this);
    this.handleControllerChange = this.handleControllerChange.bind(this);
  }

  getState() {
    return {
      ...this.state,
      releaseNotes: [...this.state.releaseNotes],
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  patch(partial) {
    this.state = { ...this.state, ...partial };
    const snapshot = this.getState();
    for (const listener of this.listeners) listener(snapshot);
  }

  isSupported() {
    return Boolean(
      this.serviceWorker &&
      typeof this.serviceWorker.register === 'function' &&
      this.locationImpl &&
      ['http:', 'https:'].includes(this.locationImpl.protocol) &&
      this.windowImpl &&
      this.documentImpl,
    );
  }

  async init() {
    if (this.initialized || this.initializing) return;
    this.initializing = true;

    if (!this.isSupported()) {
      this.initialized = true;
      this.initializing = false;
      this.patch({
        status: 'unsupported',
        error: null,
        lastCheckFailed: false,
      });
      return;
    }

    this.patch({ status: 'checking', error: null, lastCheckFailed: false });
    this.hadControllerAtInit = Boolean(this.serviceWorker.controller);
    if (!this.globalListenersBound) {
      // Vor der Registrierung anmelden: Ein sehr schneller Update-Worker kann
      // die Seite bereits übernehmen, bevor register() aufgelöst ist.
      this.serviceWorker.addEventListener('controllerchange', this.handleControllerChange);
      this.documentImpl.addEventListener('visibilitychange', this.handleVisibility);
      this.windowImpl.addEventListener('online', this.handleOnline);
      this.globalListenersBound = true;
    }
    try {
      const registration = await this.serviceWorker.register(this.registerUrl, {
        scope: './',
        updateViaCache: 'none',
      });
      this.registration = registration;
      this.watchRegistration(registration);
      if (!this.intervalId) {
        this.intervalId = this.windowImpl.setInterval(() => {
          if (this.documentImpl.visibilityState === 'visible') this.checkForUpdate();
        }, this.intervalMs);
      }
      this.initialized = true;
      this.initializing = false;

      if (registration.waiting && this.serviceWorker.controller) {
        this.handleInstalledWorker(registration.waiting);
        return;
      }
      await this.checkForUpdate();
    } catch (error) {
      this.initializing = false;
      this.initialized = false;
      this.patch({
        status: 'error',
        error: 'Die Updateprüfung konnte nicht gestartet werden. Prüfe deine Verbindung und versuche es erneut.',
        lastCheckFailed: true,
        lastCheckedAt: new Date().toISOString(),
      });
    }
  }

  retry() {
    if (this.registration) return this.checkForUpdate({ manual: true });
    return this.init();
  }

  watchRegistration(registration) {
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      if (worker) this.watchWorker(worker);
    });
    if (registration.installing) this.watchWorker(registration.installing);
  }

  watchWorker(worker) {
    if (!worker || this.observedWorkers.has(worker)) return;
    this.observedWorkers.add(worker);
    worker.addEventListener('statechange', () => this.handleWorkerState(worker));
    this.handleWorkerState(worker);
  }

  handleWorkerState(worker) {
    if (worker.state === 'installed') {
      if (this.serviceWorker.controller) this.handleInstalledWorker(worker);
    } else if (worker.state === 'activated') {
      if (this.updateDetected || this.reloadRequested) return;
      if (this.state.status === 'checking') this.finalizeCheck({ failed: false });
    } else if (worker.state === 'redundant') {
      if (this.state.status === 'checking' && !this.updateDetected) {
        this.finalizeCheck({ failed: true });
      }
    }
  }

  handleInstalledWorker(worker) {
    if (this.updateDetected) return;
    this.updateDetected = true;
    this.availableWorker = worker;
    this.patch({
      status: 'available',
      availableVersion: null,
      releaseNotes: [],
      error: null,
      lastCheckFailed: false,
      lastCheckedAt: new Date().toISOString(),
    });
    this.loadReleaseInfo();
  }

  async fetchReleaseInfo() {
    const base = this.documentImpl?.baseURI || this.locationImpl?.href;
    if (!base) return null;
    try {
      const url = new URL(this.versionUrl, base);
      url.searchParams.set('t', String(Date.now()));
      const response = await this.fetchImpl(url.href, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const info = await response.json();
      if (!info || typeof info.version !== 'string' || !info.version.trim()) return null;
      const version = info.version.trim();
      const releaseNotes = Array.isArray(info.notes)
        ? info.notes.filter((note) => typeof note === 'string' && note.trim()).map((note) => note.trim())
        : [];
      return { version, releaseNotes };
    } catch (error) {
      // Ein fehlendes Versionsdetail ist kein Hindernis für das Update selbst.
      return null;
    }
  }

  async loadReleaseInfo() {
    const info = await this.fetchReleaseInfo();
    if (!info || !this.updateDetected || this.state.status !== 'available') return;
    this.patch({
      availableVersion: info.version !== this.currentVersion ? info.version : null,
      releaseNotes: info.releaseNotes,
    });
  }

  async checkForUpdate({ manual = false } = {}) {
    if (!this.isSupported()) {
      if (this.state.status !== 'unsupported') {
        this.patch({ status: 'unsupported', error: null });
      }
      return;
    }
    if (!this.registration || this.initializing) return;
    if (this.state.status === 'applying' || this.state.status === 'available') return;
    if (this.checkInFlight) return;

    this.checkInFlight = true;
    this.manualInFlight = manual;
    this.lastCheckStartedAt = Date.now();
    if (manual || this.state.status !== 'checking') {
      this.patch({ status: 'checking', error: null });
    }

    try {
      await this.registration.update();
    } catch (error) {
      this.checkInFlight = false;
      this.finalizeCheck({ failed: true });
      return;
    }
    this.checkInFlight = false;

    if (this.state.status === 'applying' || this.updateDetected) return;

    const registration = this.registration;
    if (registration.waiting && this.serviceWorker.controller) {
      this.handleInstalledWorker(registration.waiting);
      return;
    }
    if (registration.installing) {
      this.watchWorker(registration.installing);
      return;
    }

    // Sicherheitsnetz, falls ein bereits aktiver neuer Worker die Seite
    // übernommen hat, bevor der Updater seine Beobachtung starten konnte.
    const info = await this.fetchReleaseInfo();
    if (info && info.version !== this.currentVersion && !this.updateDetected) {
      this.updateDetected = true;
      this.patch({
        status: 'available',
        availableVersion: info.version,
        releaseNotes: info.releaseNotes,
        error: null,
        lastCheckFailed: false,
        lastCheckedAt: new Date().toISOString(),
      });
      return;
    }
    this.finalizeCheck({ failed: false });
  }

  finalizeCheck({ failed }) {
    if (this.updateDetected || this.state.status === 'applying' || this.state.status === 'available') return;
    const manual = this.manualInFlight;
    this.manualInFlight = false;
    const checkedAt = new Date().toISOString();
    if (failed) {
      this.patch(manual
        ? {
            status: 'error',
            error: 'Die Updateprüfung ist gerade nicht möglich. Prüfe deine Internetverbindung und versuche es erneut.',
            lastCheckFailed: true,
            lastCheckedAt: checkedAt,
          }
        : {
            status: 'idle',
            error: null,
            lastCheckFailed: true,
            lastCheckedAt: checkedAt,
          });
      return;
    }
    this.patch({
      status: 'idle',
      error: null,
      lastCheckFailed: false,
      lastCheckedAt: checkedAt,
    });
  }

  handleVisibility() {
    if (this.documentImpl.visibilityState !== 'visible') return;
    this.maybeCheck();
  }

  handleOnline() {
    if (!this.registration && this.state.status === 'error') {
      this.init();
      return;
    }
    this.maybeCheck();
  }

  maybeCheck() {
    if (!this.initialized || this.checkInFlight || this.updateDetected) return;
    if (this.state.status !== 'idle') return;
    if (Date.now() - this.lastCheckStartedAt < this.minGapMs) return;
    this.checkForUpdate();
  }

  handleControllerChange() {
    if (this.reloadRequested) {
      if (this.reloading) return;
      this.reloading = true;
      if (this.applyTimer) this.windowImpl.clearTimeout(this.applyTimer);
      this.locationImpl.reload();
      return;
    }

    const hadController = this.hadControllerAtInit;
    this.hadControllerAtInit = Boolean(this.serviceWorker.controller);
    if (!hadController) {
      // Erste Installation: Der Worker übernimmt nur die Kontrolle, das ist
      // noch kein Update. Ab jetzt gilt jede weitere Übernahme als Update.
      if (this.state.status === 'checking' && !this.updateDetected) {
        this.finalizeCheck({ failed: false });
      }
      return;
    }
    if (!this.updateDetected) {
      // Auch wenn das updatefound-Ereignis sehr früh kam: Ein neuer Controller
      // bedeutet, dass eine neue App-Version bereitliegt.
      this.updateDetected = true;
      this.availableWorker = this.serviceWorker.controller;
      this.patch({
        status: 'available',
        availableVersion: null,
        releaseNotes: [],
        error: null,
        lastCheckFailed: false,
        lastCheckedAt: new Date().toISOString(),
      });
      this.loadReleaseInfo();
    }
  }

  applyUpdate() {
    if (this.state.status !== 'available') return false;
    this.reloadRequested = true;
    this.patch({ status: 'applying', error: null });

    const waiting = this.registration?.waiting;
    const worker = this.availableWorker;
    const activationPending = Boolean(waiting) ||
      Boolean(worker && worker.state !== 'activated' && worker.state !== 'redundant');
    if (waiting) {
      // Normalerweise aktiviert sich der neue Worker selbst. Falls er wartet,
      // wird er hier zum Übernehmen aufgefordert; controllerchange lädt neu.
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } else if (worker && worker.state === 'installed') {
      // Der Worker steckt kurz vor der Aktivierung. Ein erneutes Signal ist
      // unschädlich und schließt den Fall eines wartenden Workers ab.
      worker.postMessage({ type: 'SKIP_WAITING' });
    }
    if (activationPending) {
      this.applyTimer = this.windowImpl.setTimeout(() => {
        if (!this.reloadRequested || this.reloading) return;
        this.reloadRequested = false;
        this.patch({
          status: 'available',
          error: 'Das Update konnte nicht abgeschlossen werden. Schließe bitte alle Fenster von Muzi Notes und öffne die App erneut.',
        });
      }, 8000);
      return true;
    }

    // Der neue Service Worker kontrolliert die Seite bereits; ein Neuladen
    // holt die neue Oberfläche und die frisch gecachten Dateien.
    this.locationImpl.reload();
    return true;
  }
}
