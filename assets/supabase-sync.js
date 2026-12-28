(function () {
  'use strict';

  var TABLE = 'simulazioni';
  var SCHEMA_VERSION = 2;

  var KEYS = {
    url: 'supabase_url',
    anonKey: 'supabase_anon_key',
    pending: 'supabase_pending_sync'
  };

  var scriptTag = document.currentScript || (function () {
    var tags = document.querySelectorAll('script[data-supabase-sync]');
    return tags[tags.length - 1];
  })();

  function config(name, fallback) {
    if (!scriptTag) return fallback;
    return scriptTag.getAttribute('data-' + name) || fallback;
  }

  var appSlug = config('app', '');
  var stateKey = config('state-key', '');
  var storicoKey = config('storico-key', '');

  var status = 'idle';
  var client = null;
  var pushTimer = null;
  var syncing = false;

  function ls(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function lsSet(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function lsRemove(key) { try { localStorage.removeItem(key); } catch (e) {} }

  function cfg() {
    var base = window.SUPABASE_CONFIG || {};
    return {
      url: ls(KEYS.url) || base.url,
      anonKey: ls(KEYS.anonKey) || base.anonKey
    };
  }

  function isConfigured() {
    var c = cfg();
    return Boolean(c.url && c.anonKey && !/TUO-PROGETTO/.test(c.url) && !/\.\.\./.test(c.anonKey));
  }

  function getClient() {
    if (client) return client;
    var c = cfg();
    if (!isConfigured() || typeof supabaseJs === 'undefined') return null;
    client = supabaseJs.createClient(c.url, c.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    return client;
  }

  function lsSetUrl(url, key) { if (url) lsSet(KEYS.url, url); }
  function lsSetKey(key, value) { if (value) lsSet(KEYS.anonKey, value); }

  function lsUrl() { return ls(KEYS.url); }
  function lsAnonKey() { return ls(KEYS.anonKey); }

  function session() {
    var c = getClient();
    if (!c) return Promise.resolve(null);
    return c.auth.getSession().then(function (res) { return res.data && res.data.session; });
  }

  function isConnected() {
    if (!isConfigured()) return false;
    var c = getClient();
    if (!c) return false;
    var s = c.auth && c.auth.getSession ? null : null;
    return Boolean(c && c.auth);
  }

  var STATUS_LABELS = {
    synced: 'Connesso e sincronizzato',
    syncing: 'Sincronizzazione in corso…',
    offline: 'Offline — salvataggio solo locale',
    disconnected: 'Online — non connesso',
    'no-config': 'Progetto non configurato',
    error: 'Errore di connessione'
  };

  function currentStatus() {
    if (status === 'syncing') return 'syncing';
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
    if (!isConfigured()) return 'no-config';
    if (hasSessionCached()) return status === 'error' ? 'error' : 'synced';
    return 'disconnected';
  }

  var sessionCache = null;
  function hasSessionCached() { return Boolean(sessionCache); }

  function setStatus(next) {
    status = next;
    emitStatus();
  }

  function emitStatus() {
    document.dispatchEvent(new CustomEvent('cloud:status', {
      detail: { status: currentStatus(), connected: hasSessionCached() && isConfigured() }
    }));
  }

  function deviceType() {
    return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
  }

  function connect(email) {
    var c = getClient();
    if (!c) {
      window.alert('Configura prima URL e chiave anon del progetto Supabase dalla pagina di sincronizzazione.');
      location.href = '../sincronizzazione.html';
      return Promise.resolve(false);
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      window.alert('Sei offline: connettiti alla rete per effettuare il login.');
      return Promise.resolve(false);
    }
    var redirectTo = new URL('.', location.href).href;
    return c.auth.signInWithOtp({
      email: email,
      options: { emailRedirectTo: redirectTo }
    }).then(function (res) {
      if (res.error) throw res.error;
      return true;
    });
  }

  function disconnect() {
    var c = getClient();
    lsRemove(KEYS.pending);
    sessionCache = null;
    setStatus('idle');
    if (c) c.auth.signOut().catch(function () {});
    emitStatus();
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

  function buildRow(payload, storico) {
    return {
      app: appSlug,
      timestamp: (payload && payload.savedAt) || new Date().toISOString(),
      stato: payload || {},
      storico: storico,
      versione: SCHEMA_VERSION,
      dispositivo: deviceType()
    };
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
    if (!appSlug || !stateKey || syncing) return Promise.resolve(false);
    var c = getClient();
    if (!c) return Promise.resolve(false);
    return session().then(function (sess) {
      if (!sess) return false;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        markPending();
        emitStatus();
        return false;
      }
      syncing = true;
      setStatus('syncing');
      var userId = sess.user.id;
      return c.from(TABLE).select('id,timestamp,stato,storico')
        .eq('user_id', userId).eq('app', appSlug).maybeSingle()
        .then(function (res) {
          if (res.error) throw res.error;
          var record = res.data;
          var local = readLocalState();
          var localTs = (local && local.savedAt) || '1970-01-01T00:00:00.000Z';
          var remoteTs = (record && record.timestamp) || '1970-01-01T00:00:00.000Z';
          var remoteNewer = new Date(remoteTs) > new Date(localTs);
          var localNewer = new Date(localTs) > new Date(remoteTs);
          if (record && remoteNewer) {
            return pullRemote(record).then(function () { return true; });
          }
          if (local || hasPending()) {
            if (localNewer || hasPending()) {
              var row = buildRow(local, readLocalStorico());
              row.user_id = userId;
              var q = record
                ? c.from(TABLE).update(row).eq('id', record.id)
                : c.from(TABLE).insert(row);
              return q.then(function (w) {
                if (w.error) throw w.error;
                clearPending();
                return true;
              });
            }
          }
          return true;
        });
    }).then(function (did) {
      syncing = false;
      setStatus('idle');
      emitStatus();
      return did;
    }).catch(function (error) {
      syncing = false;
      if (/auth|JWT|401|403/i.test(String(error && error.message || error))) {
        sessionCache = null;
      } else {
        setStatus('error');
      }
      markPending();
      emitStatus();
      return false;
    });
  }

  function pullRemote(record) {
    if (record.stato && typeof record.stato === 'object') {
      lsSet(stateKey, JSON.stringify(record.stato));
    }
    if (Array.isArray(record.storico)) {
      lsSet(storicoKey, JSON.stringify(record.storico.slice(-50)));
    }
    document.dispatchEvent(new CustomEvent('cloud:pull', {
      detail: {
        payload: record.stato,
        data: record.stato && (record.stato.data || record.stato.dati) || null,
        storico: record.storico,
        timestamp: record.timestamp
      }
    }));
    return Promise.resolve();
  }

  function onLocalSave() {
    if (!appSlug) return;
    if (!hasSessionCached() || !isConfigured() || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      markPending();
      emitStatus();
      return;
    }
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { sync(); }, 1500);
  }

  function setConfig(url, anonKey) {
    if (url) lsSet(KEYS.url, url);
    if (anonKey) lsSet(KEYS.anonKey, anonKey);
    client = null;
    emitStatus();
  }

  window.CloudSync = {
    connect: connect,
    disconnect: disconnect,
    sync: sync,
    onLocalSave: onLocalSave,
    setConfig: setConfig,
    status: currentStatus,
    isConnected: function () { return hasSessionCached() && isConfigured(); },
    labels: STATUS_LABELS
  };
  window.AirtableSync = window.CloudSync;

  function init() {
    var c = getClient();
    if (!c) { emitStatus(); return; }
    c.auth.getSession().then(function (res) {
      sessionCache = res.data && res.data.session;
      emitStatus();
      if (sessionCache && appSlug) sync();
    });
    c.auth.onAuthStateChange(function (event, sess) {
      sessionCache = sess;
      emitStatus();
      if (event === 'SIGNED_IN' && appSlug) sync();
    });
    window.addEventListener('online', function () {
      emitStatus();
      if (sessionCache && appSlug) sync();
    });
    window.addEventListener('offline', function () { emitStatus(); });
    emitStatus();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
