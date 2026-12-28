(function () {
  const CONN_KEY = 'programmi_airtable_token';
  const CONN_STATE_KEY = 'programmi_conn_state';

  function at() { return window.CloudSync || window.AirtableSync || null; }

  function getConnState() {
    const a = at();
    if (a && typeof a.status === 'function') {
      const s = a.status();
      if (s === 'synced') return 'connected';
      if (s === 'syncing') return 'syncing';
      if (s === 'offline') return 'offline';
      return 'disconnected';
    }
    try {
      const token = localStorage.getItem(CONN_KEY);
      if (!token) return 'disconnected';
      const state = localStorage.getItem(CONN_STATE_KEY);
      if (state === 'syncing') return 'syncing';
      return 'connected';
    } catch (e) {
      return 'disconnected';
    }
  }

  function setConnState(state) {
    try { localStorage.setItem(CONN_STATE_KEY, state); } catch (e) {}
    updateConnUI();
  }

  function statusLabel(state) {
    const a = at();
    if (a && a.labels) {
      const raw = a.status();
      if (a.labels[raw]) return a.labels[raw];
    }
    switch (state) {
      case 'connected': return 'Sincronizzato';
      case 'syncing': return 'Sincronizzazione...';
      case 'offline': return 'Offline';
      default: return 'Non connesso';
    }
  }

  function updateConnUI() {
    const a = at();
    const state = (typeof navigator !== 'undefined' && navigator.onLine === false && !a) ? 'offline' : getConnState();
    const dot = document.getElementById('ch-conn-dot');
    const label = document.getElementById('ch-conn-label');
    if (dot) { dot.className = 'ch-dot ' + state; }
    if (label) { label.textContent = statusLabel(state); }

    const menu = document.getElementById('ch-conn-menu');
    if (!menu) return;
    const connected = a ? a.isConnected() : state === 'connected' || state === 'syncing';
    const connectBtn = document.getElementById('ch-conn-connect');
    const disconnectBtn = document.getElementById('ch-conn-disconnect');
    const info = document.getElementById('ch-conn-info');
    if (connectBtn) connectBtn.style.display = connected ? 'none' : 'flex';
    if (disconnectBtn) disconnectBtn.style.display = connected ? 'flex' : 'none';
    if (info) {
      info.textContent = connected
        ? 'I tuoi dati sono sincronizzati con il tuo progetto Supabase personale.'
        : 'Accedi con la tua email per sincronizzare i dati tra i dispositivi. Nessun altro vede i tuoi dati.';
    }
  }

  function toggleMenu(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('ch-conn-menu');
    if (menu) menu.classList.toggle('open');
  }

  function connectGoogle() {
    const a = at();
    if (a && typeof a.connect === 'function') {
      const email = window.prompt('Inserisci la tua email per ricevere il link di accesso:');
      if (!email) return;
      a.connect(email).then(function (ok) {
        if (ok) window.alert('Ti abbiamo inviato una email: clicca il link per accedere e sincronizzare.');
      }).catch(function (err) {
        window.alert('Errore di accesso: ' + (err && err.message || err));
      });
      return;
    }
    window.location.href = '../sincronizzazione.html';
  }

  function disconnect() {
    const a = at();
    if (a && typeof a.disconnect === 'function') { a.disconnect(); }
    try {
      localStorage.removeItem(CONN_KEY);
      localStorage.removeItem(CONN_STATE_KEY);
    } catch (e) {}
    updateConnUI();
    toggleMenu();
  }

  window.renderCommonHeader = function (opts) {
    const title = opts.title || '';
    const subtitle = opts.subtitle || '';
    const actionsHtml = opts.actions || '';

    const header = document.createElement('header');
    header.className = 'ch-header';
    header.innerHTML =
      '<div class="ch-left">' +
        '<a class="ch-home" href="../index.html" title="Torna alla home">' +
          '<i class="fa-solid fa-arrow-left"></i><span>Home</span>' +
        '</a>' +
        '<div class="ch-title-wrap">' +
          '<h1 class="ch-title">' + title + '</h1>' +
          (subtitle ? '<p class="ch-subtitle">' + subtitle + '</p>' : '') +
        '</div>' +
      '</div>' +
      '<div class="ch-right">' +
        '<div class="ch-actions">' + actionsHtml + '</div>' +
        '<div class="ch-conn" data-airtable-sync-mount>' +
          '<button class="ch-conn-toggle" id="ch-conn-toggle" type="button">' +
            '<span class="ch-dot disconnected" id="ch-conn-dot"></span>' +
            '<span id="ch-conn-label">Non connesso</span>' +
            '<i class="fa-solid fa-chevron-down" style="font-size:9px;"></i>' +
          '</button>' +
          '<div class="ch-conn-menu" id="ch-conn-menu">' +
            '<div class="ch-conn-info" id="ch-conn-info"></div>' +
            '<button class="ch-conn-item" id="ch-conn-connect" type="button">' +
              '<i class="fa-solid fa-envelope" style="color:#00c2ff;"></i> Accedi con email' +
            '</button>' +
            '<button class="ch-conn-item danger" id="ch-conn-disconnect" type="button" style="display:none;">' +
              '<i class="fa-solid fa-link-slash"></i> Disconnetti' +
            '</button>' +
            '<div class="ch-conn-divider"></div>' +
            '<a class="ch-conn-item" href="../sincronizzazione.html" style="text-decoration:none;">' +
              '<i class="fa-solid fa-circle-info" style="color:#00c2ff;"></i> Come funziona?' +
            '</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    const body = document.body;
    body.insertBefore(header, body.firstChild);

    document.getElementById('ch-conn-toggle').addEventListener('click', toggleMenu);
    const connectBtn = document.getElementById('ch-conn-connect');
    const disconnectBtn = document.getElementById('ch-conn-disconnect');
    if (connectBtn) connectBtn.addEventListener('click', connectGoogle);
    if (disconnectBtn) disconnectBtn.addEventListener('click', disconnect);
    document.addEventListener('click', function (e) {
      const menu = document.getElementById('ch-conn-menu');
      const toggle = document.getElementById('ch-conn-toggle');
      if (menu && toggle && !menu.contains(e.target) && !toggle.contains(e.target)) {
        menu.classList.remove('open');
      }
    });

    window.addEventListener('online', updateConnUI);
    window.addEventListener('offline', updateConnUI);
    document.addEventListener('airtable:status', updateConnUI);
    document.addEventListener('airtable:pull', updateConnUI);
    document.addEventListener('cloud:status', updateConnUI);
    document.addEventListener('cloud:pull', updateConnUI);
    updateConnUI();
  };

  window.setConnState = setConnState;
  window.getConnState = getConnState;
  window.updateConnUI = updateConnUI;
})();
