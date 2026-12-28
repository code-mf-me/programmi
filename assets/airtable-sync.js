(function () {
  'use strict';

  var AIRTABLE_CLIENT_ID_DEFAULT = '314da212-270b-4848-b049-427b4d078dc3';
  var SCOPES = 'data.records:read data.records:write schema.bases:read';
  var API_BASE = 'https://api.airtable.com/v0';
  var AUTHORIZE_URL = 'https://airtable.com/oauth2/v1/authorize';
  var TOKEN_URL = 'https://airtable.com/oauth2/v1/token';
  var REVOKE_URL = 'https://airtable.com/oauth2/v1/revoke';
  var TABLE_NAME = 'simulazioni';
  var SCHEMA_VERSION = 2;
  var LONG_TEXT_LIMIT = 100000;

  var KEYS = {
    accessToken: 'airtable_access_token',
    refreshToken: 'airtable_refresh_token',
    expiresAt: 'airtable_expires_at',
    baseId: 'airtable_base_id',
    clientId: 'airtable_client_id',
    pat: 'airtable_pat',
    pending: 'airtable_pending_sync'
  };

  var scriptTag = document.currentScript || (function () {
    var tags = document.querySelectorAll('script[data-airtable-sync]');
    return tags[tags.length - 1];
  })();

  function config(name, fallback) {
    if (!scriptTag) return fallback;
    return scriptTag.getAttribute('data-' + name) || fallback;
  }

  var appSlug = config('app', '');
  var stateKey = config('state-key', '');
  var storicoKey = config('storico-key', '');
  var callbackUrl = (function () {
    var src = scriptTag ? scriptTag.getAttribute('src') : '';
    if (!src) return 'https://code-mf-me.github.io/programmi/airtable-callback.html';
    return new URL('../airtable-callback.html', new URL(src, location.href)).href;
  })();

  var status = 'idle';
  var widget = null;
  var pushTimer = null;
  var syncing = false;

  function ls(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function lsSet(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function lsRemove(key) { try { localStorage.removeItem(key); } catch (e) {} }

  function clientId() { return ls(KEYS.clientId) || AIRTABLE_CLIENT_ID_DEFAULT; }
  function accessToken() { return ls(KEYS.accessToken) || ls(KEYS.pat); }
  function baseId() { return ls(KEYS.baseId); }
  function hasPat() { return Boolean(ls(KEYS.pat)); }

  function tokenValid() {
    if (hasPat()) return true;
    var token = accessToken();
    if (!token) return false;
    var expiresAt = Number(ls(KEYS.expiresAt) || 0);
    if (expiresAt && Date.now() >= expiresAt) return false;
    return true;
  }

  function isConnected() { return tokenValid() && Boolean(baseId()); }

  function setStatus(next) {
    status = next;
    renderWidget();
    emitStatus();
  }

  function emitStatus() {
    document.dispatchEvent(new CustomEvent('airtable:status', {
      detail: { status: currentStatus(), connected: isConnected() }
    }));
  }

  function currentStatus() {
    if (status === 'syncing') return 'syncing';
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
    if (isConnected()) return status === 'error' ? 'error' : 'synced';
    if (accessToken()) return 'no-base';
    return 'disconnected';
  }

  var STATUS_LABELS = {
    synced: 'Connesso e sincronizzato',
    syncing: 'Sincronizzazione in corso…',
    offline: 'Offline — salvataggio solo locale',
    disconnected: 'Online — non connesso',
    'no-base': 'Connesso — base non trovata',
    error: 'Errore di connessione'
  };

  function deviceType() {
    return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
  }

  function randomVerifier() {
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    var bytes = new Uint8Array(64);
    crypto.getRandomValues(bytes);
    var out = '';
    for (var i = 0; i < 64; i++) out += chars[bytes[i] % chars.length];
    return out;
  }

  function base64url(buffer) {
    var bytes = new Uint8Array(buffer);
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function connect() {
    var id = clientId();
    if (!id) {
      window.alert('Configura prima il Client ID dell\'integrazione Airtable dalla pagina di sincronizzazione.');
      location.href = new URL('sincronizzazione.html', new URL(callbackUrl)).href;
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      window.alert('Sei offline: connettiti alla rete per effettuare il login.');
      return;
    }
    var verifier = randomVerifier();
    var state = base64url(crypto.getRandomValues(new Uint8Array(16)).buffer);
    try {
      sessionStorage.setItem('airtable_code_verifier', verifier);
      sessionStorage.setItem('airtable_oauth_state', state);
      sessionStorage.setItem('airtable_return_to', location.href);
    } catch (e) {}
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (digest) {
      var params = new URLSearchParams({
        client_id: id,
        redirect_uri: callbackUrl,
        response_type: 'code',
        scope: SCOPES,
        code_challenge: base64url(digest),
        code_challenge_method: 'S256',
        state: state
      });
      location.href = AUTHORIZE_URL + '?' + params.toString();
    });
  }

  function disconnect() {
    var token = ls(KEYS.refreshToken) || accessToken();
    lsRemove(KEYS.accessToken);
    lsRemove(KEYS.refreshToken);
    lsRemove(KEYS.expiresAt);
    lsRemove(KEYS.pat);
    lsRemove(KEYS.pending);
    setStatus('idle');
    if (token && !hasPat()) {
      fetch(REVOKE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: clientId(), token: token }).toString()
      }).catch(function () {});
    }
  }

  function setPat(pat, base) {
    if (pat) lsSet(KEYS.pat, pat);
    else lsRemove(KEYS.pat);
    if (base) lsSet(KEYS.baseId, base);
    emitStatus();
  }

  function api(path, options) {
    var headers = Object.assign({ Authorization: 'Bearer ' + accessToken() }, (options && options.headers) || {});
    return fetch(API_BASE + path, Object.assign({}, options, { headers: headers })).then(function (response) {
      if (response.status === 401) return refreshAccessToken().then(function (ok) {
        if (!ok) throw new Error('unauthorized');
        return api(path, options);
      });
      if (!response.ok) return response.json().then(function (body) {
        throw new Error((body && body.error && body.error.message) || ('HTTP ' + response.status));
      }, function () { throw new Error('HTTP ' + response.status); });
      return response.status === 204 ? {} : response.json();
    });
  }

  function refreshAccessToken() {
    var refreshToken = ls(KEYS.refreshToken);
    if (!refreshToken) {
      handleAuthFailure();
      return Promise.resolve(false);
    }
    return fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: clientId()
      }).toString()
    }).then(function (response) {
      if (!response.ok) throw new Error('refresh failed');
      return response.json();
    }).then(function (data) {
      storeTokens(data);
      renderWidget();
      return true;
    }).catch(function () {
      handleAuthFailure();
      return false;
    });
  }

  function handleAuthFailure() {
    lsRemove(KEYS.accessToken);
    lsRemove(KEYS.refreshToken);
    lsRemove(KEYS.expiresAt);
    setStatus('idle');
    renderWidget();
  }

  function storeTokens(data) {
    lsSet(KEYS.accessToken, data.access_token);
    if (data.refresh_token) lsSet(KEYS.refreshToken, data.refresh_token);
    lsSet(KEYS.expiresAt, String(Date.now() + ((data.expires_in || 3600) - 60) * 1000));
  }

  function resolveBaseId() {
    if (baseId()) return Promise.resolve(baseId());
    return api('/meta/bases').then(function (data) {
      var bases = data && data.bases || [];
      var match = bases.filter(function (b) { return /programmi-backup/i.test(b.name || ''); });
      if (match.length === 0) return null;
      lsSet(KEYS.baseId, match[0].id);
      return match[0].id;
    });
  }

  function readLocalState() {
    try {
      var raw = ls(stateKey);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function readLocalStorico() {
    try {
      var raw = ls(storicoKey);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function buildFields(payload, storico) {
    var storicoJson = JSON.stringify(storico);
    while (storicoJson.length > LONG_TEXT_LIMIT && storico.length > 1) {
      storico = storico.slice(-Math.max(1, Math.floor(storico.length / 2)));
      storicoJson = JSON.stringify(storico);
    }
    return {
      app: appSlug,
      timestamp: payload && payload.savedAt || new Date().toISOString(),
      stato: JSON.stringify(payload || {}),
      storico: storicoJson,
      versione: SCHEMA_VERSION,
      dispositivo: deviceType()
    };
  }

  function fetchRemoteRecord(base) {
    var params = new URLSearchParams({
      filterByFormula: '{app}="' + appSlug + '"',
      maxRecords: '1'
    });
    return api('/' + base + '/' + TABLE_NAME + '?' + params.toString()).then(function (data) {
      var records = data && data.records || [];
      return records.length ? records[0] : null;
    });
  }

  function writeRemote(base, record, fields) {
    if (record) {
      return api('/' + base + '/' + TABLE_NAME + '/' + record.id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fields })
      });
    }
    return api('/' + base + '/' + TABLE_NAME, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: [{ fields: fields }] })
    });
  }

  function markPending() {
    try {
      var pending = JSON.parse(ls(KEYS.pending) || '{}');
      pending[appSlug] = Date.now();
      lsSet(KEYS.pending, JSON.stringify(pending));
    } catch (e) {}
  }

  function clearPending() {
    try {
      var pending = JSON.parse(ls(KEYS.pending) || '{}');
      delete pending[appSlug];
      lsSet(KEYS.pending, JSON.stringify(pending));
    } catch (e) {}
  }

  function hasPending() {
    try {
      var pending = JSON.parse(ls(KEYS.pending) || '{}');
      return Boolean(pending[appSlug]);
    } catch (e) { return false; }
  }

  function sync() {
    if (!appSlug || !stateKey || syncing || !isConnected()) return Promise.resolve(false);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      markPending();
      renderWidget();
      return Promise.resolve(false);
    }
    syncing = true;
    setStatus('syncing');
    return resolveBaseId().then(function (base) {
      if (!base) {
        setStatus('error');
        syncing = false;
        return false;
      }
      return fetchRemoteRecord(base).then(function (record) {
        var local = readLocalState();
        var localTs = local && local.savedAt || '1970-01-01T00:00:00.000Z';
        var remoteTs = record && record.fields && record.fields.timestamp || '1970-01-01T00:00:00.000Z';
        var remoteNewer = new Date(remoteTs) > new Date(localTs);
        var localNewer = new Date(localTs) > new Date(remoteTs);
        if (record && remoteNewer) {
          return pullRemote(record).then(function () { return true; });
        }
        if (local || hasPending()) {
          if (localNewer || hasPending()) {
            return writeRemote(base, record, buildFields(local, readLocalStorico())).then(function () {
              clearPending();
              return true;
            });
          }
        }
        return isConnected();
      });
    }).then(function (did) {
      syncing = false;
      setStatus('idle');
      renderWidget();
      return did;
    }).catch(function (error) {
      syncing = false;
      if (/unauthorized|401/.test(String(error))) handleAuthFailure();
      else setStatus('error');
      markPending();
      renderWidget();
      return false;
    });
  }

  function pullRemote(record) {
    var fields = record.fields || {};
    var payload = null;
    var storico = [];
    try { payload = JSON.parse(fields.stato || 'null'); } catch (e) {}
    try { storico = JSON.parse(fields.storico || '[]'); } catch (e) {}
    if (payload && payload.data) {
      lsSet(stateKey, JSON.stringify(payload));
    }
    if (Array.isArray(storico)) {
      lsSet(storicoKey, JSON.stringify(storico.slice(-50)));
    }
    document.dispatchEvent(new CustomEvent('airtable:pull', {
      detail: {
        payload: payload,
        data: payload && (payload.data || payload.dati) || null,
        storico: storico,
        timestamp: fields.timestamp
      }
    }));
  }

  function onLocalSave() {
    if (!appSlug) return;
    if (!isConnected() || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      markPending();
      renderWidget();
      return;
    }
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { sync(); }, 1500);
  }

  function renderWidget() {
    if (!widget) return;
    var state = currentStatus();
    var badge = widget.querySelector('[data-airtable-status]');
    var button = widget.querySelector('[data-airtable-button]');
    if (badge) badge.textContent = STATUS_LABELS[state] || state;
    if (badge) badge.setAttribute('data-state', state);
    if (button) {
      button.textContent = isConnected() ? 'Disconnetti' : 'Connetti con Google';
      button.setAttribute('aria-pressed', isConnected() ? 'true' : 'false');
    }
  }

  function buildWidget() {
    if (widget || !document.body) return;
    if (document.querySelector('[data-airtable-sync-mount]')) return;
    widget = document.createElement('div');
    widget.setAttribute('data-airtable-widget', '');
    var mount = document.querySelector('[data-airtable-sync-mount]');
    if (mount) {
      widget.style.cssText = 'display:flex;gap:8px;align-items:center;font-family:system-ui,sans-serif;font-size:13px;flex-wrap:wrap;';
    } else {
      widget.style.cssText = 'position:fixed;top:12px;right:12px;z-index:9999;display:flex;gap:8px;align-items:center;font-family:system-ui,sans-serif;font-size:13px;';
    }
    var badge = document.createElement('span');
    badge.setAttribute('data-airtable-status', '');
    badge.setAttribute('role', 'status');
    badge.style.cssText = 'padding:4px 10px;border-radius:9999px;background:#e5e7eb;color:#1f2937;border:1px solid #9ca3af;white-space:nowrap;';
    badge.addEventListener('click', function () {
      var infoUrl = new URL('sincronizzazione.html', new URL(callbackUrl)).href;
      window.open(infoUrl, '_blank');
    });
    var button = document.createElement('button');
    button.setAttribute('data-airtable-button', '');
    button.type = 'button';
    button.style.cssText = 'padding:4px 10px;border-radius:8px;border:1px solid #2563eb;background:#2563eb;color:#fff;cursor:pointer;white-space:nowrap;';
    button.addEventListener('click', function () {
      if (isConnected()) disconnect(); else connect();
    });
    var style = document.createElement('style');
    style.textContent = '[data-airtable-widget]{display:none}[data-airtable-widget].ats-ready{display:flex}@media print{[data-airtable-widget].ats-ready{display:none}}[data-airtable-status][data-state="synced"]{background:#dcfce7;border-color:#16a34a}[data-airtable-status][data-state="syncing"]{background:#dbeafe;border-color:#2563eb}[data-airtable-status][data-state="offline"]{background:#fef3c7;border-color:#d97706}[data-airtable-status][data-state="error"],[data-airtable-status][data-state="no-base"]{background:#fee2e2;border-color:#dc2626}';
    document.head.appendChild(style);
    widget.appendChild(badge);
    widget.appendChild(button);
    document.body.appendChild(widget);
    widget.classList.add('ats-ready');
    renderWidget();
  }

  window.AirtableSync = {
    connect: connect,
    disconnect: disconnect,
    sync: sync,
    onLocalSave: onLocalSave,
    setPat: setPat,
    resolveBase: resolveBaseId,
    status: currentStatus,
    isConnected: isConnected,
    labels: STATUS_LABELS
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    buildWidget();
    window.addEventListener('online', function () {
      renderWidget();
      emitStatus();
      if (isConnected() && appSlug) sync();
    });
    window.addEventListener('offline', function () {
      renderWidget();
      emitStatus();
    });
    if (isConnected() && appSlug) sync();
    emitStatus();
  }
})();
