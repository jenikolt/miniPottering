// miniPottering · ui.js
// DOM-слой: загрузка, HUD, метки, инспектор, журнал, памятка, тосты.
// Логику выбора и действий держит main.js; UI только показывает состояние.

const q = (id) => document.getElementById(id);
const plural = (n, forms) => {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
};
const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));

export function createUI({ state, callbacks = {} }) {
  const body = document.body;
  const emit = (name, ...args) => { const fn = callbacks[name]; if (typeof fn === 'function') fn(...args); };

  const el = {
    loading: q('loading'), loaderStatus: q('loader-status'), loaderBar: q('loader-bar'),
    loaderFill: q('loader-bar') ? q('loader-bar').querySelector('.loader__bar-fill') : null,
    btnGas: q('btn-gas'), gasLabel: q('gas-label'), btnSound: q('btn-sound'), btnMarkers: q('btn-markers'),
    btnHelp: q('btn-help'), btnJournal: q('btn-journal'),
    hotspotLayer: q('hotspot-layer'), viewDock: q('view-dock'),
    topTime: document.querySelector('.topbar__time'), shiftTime: document.querySelector('.shift__date'), hint: q('shift-hint'),
    statGas: q('stat-gas'), statKiln: q('stat-kiln'), statWheel: q('stat-wheel'), statShelf: q('stat-shelf'),
    inspector: q('inspector'), inspectorIcon: q('inspector-icon'), inspectorIndex: q('inspector-index'),
    inspectorEyebrow: q('inspector-eyebrow'), inspectorTitle: q('inspector-title'), inspectorLead: q('inspector-lead'),
    inspectorBody: q('inspector-body'), inspectorMeta: q('inspector-meta'), inspectorAction: q('inspector-action'),
    inspectorActionLabel: q('inspector-action-label'), inspectorActionHint: q('inspector-action-hint'),
    inspectorFootnote: q('inspector-footnote'), inspectorClose: q('inspector-close'),
    inspectorStatus: q('inspector-status'), inspectorStatusText: q('inspector-status-text'),
    inspectorProgress: q('inspector-progress'), inspectorProgressFill: q('inspector-progress-fill'),
    journalPanel: q('journal-panel'), journalClose: q('journal-close'), journalList: q('journal-list'),
    toastRegion: q('toast-region'), helpModal: q('help-modal'), helpClose: q('help-close'),
  };

  const specMap = new Map();
  const hotspotEls = new Map();
  let currentSpec = null;
  let currentMetaKey = '';
  let closeInspectorTimer = 0;
  let closeJournalTimer = 0;
  let closeHelpTimer = 0;
  let lastFocus = null;
  let prevHelpFocus = null;
  let journalLogs = [];
  let loadingDone = false;
  const toastTimers = new WeakMap();

  // ---------------------------------------------------------------------------
  // Загрузочный оверлей
  // ---------------------------------------------------------------------------
  function setLoading(progress, status) {
    const p = Math.max(0, Math.min(100, Math.round(progress)));
    if (el.loaderFill) el.loaderFill.style.width = p + '%';
    if (el.loaderBar) el.loaderBar.setAttribute('aria-valuenow', String(p));
    if (status && el.loaderStatus) el.loaderStatus.textContent = status;
  }

  function finishLoading() {
    if (loadingDone) return;
    loadingDone = true;
    setLoading(100, 'Мастерская открыта — входите');
    body.classList.add('is-ready');
    requestAnimationFrame(() => {
      if (el.loading) el.loading.classList.add('is-done');
    });
    setTimeout(() => { if (el.loading) el.loading.hidden = true; }, 1250);
  }

  function failLoading(message) {
    if (el.loaderStatus) el.loaderStatus.textContent = message || 'Не удалось зажечь газовые рожки. Обновите страницу.';
    if (el.loaderFill) el.loaderFill.style.width = '100%';
    if (el.loaderBar) el.loaderBar.setAttribute('aria-valuenow', '100');
    if (el.loading) el.loading.classList.add('is-error');
  }

  // ---------------------------------------------------------------------------
  // HUD, кнопки, метки
  // ---------------------------------------------------------------------------
  const setText = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };

  function refreshHud() {
    if (!el.btnGas) return;
    const stamp = '21 октября 1896 · ' + (state.clockText || '19:40');
    setText(el.topTime, stamp); setText(el.shiftTime, stamp);
    if (state.hint) setText(el.hint, state.hint);
    const gasOn = !!state.gasOn;
    const gasCount = Number(state.gasCount) || 4;
    el.btnGas.setAttribute('aria-pressed', gasOn ? 'true' : 'false');
    el.btnGas.classList.toggle('is-on', gasOn);
    el.btnGas.setAttribute('aria-label', gasOn ? 'Газовые рожки: погасить освещение' : 'Газовые рожки: зажечь освещение');
    if (el.gasLabel) el.gasLabel.textContent = gasOn ? ('Газ · ' + gasCount + ' ' + plural(gasCount, ['рожок', 'рожка', 'рожков'])) : 'Газ · погашен';

    const soundOn = !!state.soundOn;
    el.btnSound.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    el.btnSound.classList.toggle('is-on', soundOn);
    el.btnSound.setAttribute('aria-label', soundOn ? 'Звук мастерской: выключить' : 'Звук мастерской: включить');

    const markersOn = !!state.markersOn;
    el.btnMarkers.setAttribute('aria-pressed', markersOn ? 'true' : 'false');
    el.btnMarkers.classList.toggle('is-on', markersOn);
    if (el.hotspotLayer) el.hotspotLayer.hidden = !markersOn;

    const temp = Math.round(Number(state.kilnTemp) || 24);
    if (el.statGas) el.statGas.textContent = gasOn ? (gasCount + ' ' + plural(gasCount, ['рожок', 'рожка', 'рожков']) + ' горят') : 'погашен';
    if (el.statKiln) el.statKiln.textContent = state.kilnOn ? ('обжиг · ' + temp + ' °C') : (temp > 80 ? ('остывает · ' + temp + ' °C') : ('холодный · ' + temp + ' °C'));
    const pct = Math.round(clamp01(state.wheelProgress) * 100);
    if (el.statWheel) el.statWheel.textContent = state.wheelComplete ? 'кувшин готов' : (state.wheelRunning ? ('вращается · ' + pct + '%') : (pct > 0 ? ('пауза · ' + pct + '%') : 'остановлен'));
    const count = Number(state.shelfCount) || 0;
    if (el.statShelf) el.statShelf.textContent = count ? (count + ' ' + plural(count, ['изделие', 'изделия', 'изделий'])) : '—';
  }

  function setActiveView(name) {
    body.classList.toggle('is-exploring', name !== 'overview');
    if (!el.viewDock) return;
    el.viewDock.querySelectorAll('.dock-btn').forEach((btn) => {
      const active = btn.dataset.view === name;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
    });
  }

  function buildHotspots() {
    if (!el.hotspotLayer) return;
    el.hotspotLayer.replaceChildren();
    hotspotEls.clear();
    const ordered = Array.from(specMap.values())
      .filter((s) => s.hotspot !== false && s.anchor)
      .sort((a, b) => (parseInt(a.index, 10) || 99) - (parseInt(b.index, 10) || 99));
    for (const spec of ordered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot';
      btn.dataset.id = spec.id;
      btn.setAttribute('aria-label', (spec.title || 'Предмет') + ' — открыть карточку');
      const pulse = document.createElement('span'); pulse.className = 'hotspot__pulse'; pulse.setAttribute('aria-hidden', 'true');
      const dot = document.createElement('span'); dot.className = 'hotspot__dot'; dot.setAttribute('aria-hidden', 'true');
      const num = document.createElement('span'); num.className = 'hotspot__num'; num.textContent = spec.index || '•';
      const label = document.createElement('span'); label.className = 'hotspot__label'; label.textContent = spec.shortTitle || spec.title || 'Предмет';
      btn.append(pulse, dot, num, label);
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        emit('onSelect', spec.id, { source: 'hotspot' });
      });
      el.hotspotLayer.appendChild(btn);
      hotspotEls.set(spec.id, btn);
    }
    applyHotspotStates();
  }

  // Габариты меток кэшируются: чтение layout в каждом кадре заставляло браузер пересчитывать страницу.
  const hotspotBox = new WeakMap();
  function measureHotspots() { for (const btn of hotspotEls.values()) hotspotBox.delete(btn); }

  function applyHotspotStates() {
    measureHotspots();
    const activeId = currentSpec ? currentSpec.id : null;
    for (const [id, btn] of hotspotEls) {
      const active = id === activeId;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-dimmed', !!activeId && !active);
      if (active) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
    }
  }

  function updateHotspots(positions) {
    for (const [id, btn] of hotspotEls) {
      const p = positions && positions.get ? positions.get(id) : null;
      if (!p || !p.visible) {
        if (!btn.hidden) btn.hidden = true;
        continue;
      }
      if (btn.hidden) btn.hidden = false;
      const x = p.x, y = p.y;
      // Не даём подписи уехать за край экрана: мягко поджимаем метку внутрь.
      let box = hotspotBox.get(btn);
      if (!box) {
        const b = btn.getBoundingClientRect(), left = parseFloat(btn.style.left) || 0;
        box = { l: b.left - left, r: b.right - left };
        if (b.width > 0) hotspotBox.set(btn, box);
      }
      const w = window.innerWidth;
      const dx = x + box.l < 8 ? 8 - x - box.l : Math.min(0, w - 8 - x - box.r);
      btn.style.left = (x + dx).toFixed(1) + 'px';
      btn.style.top = y.toFixed(1) + 'px';
    }
  }

  // ---------------------------------------------------------------------------
  // Инспектор
  // ---------------------------------------------------------------------------
  function renderInspectorStatic(spec) {
    const icon = String(spec.icon || 'star').replace(/[^a-z0-9-]/gi, '') || 'star';
    const known = document.getElementById('icon-' + icon) ? icon : 'star';
    if (el.inspectorIcon) el.inspectorIcon.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#icon-' + known + '"></use></svg>';
    if (el.inspectorIndex) el.inspectorIndex.textContent = spec.index || '—';
    if (el.inspectorEyebrow) el.inspectorEyebrow.textContent = spec.eyebrow || 'ЭКСПОНАТ';
    if (el.inspectorTitle) el.inspectorTitle.textContent = spec.title || '';
    if (el.inspectorLead) el.inspectorLead.textContent = spec.lead || '';
    if (el.inspectorBody) el.inspectorBody.textContent = spec.body || '';
    if (el.inspectorFootnote) el.inspectorFootnote.textContent = spec.footnote || 'Осмотрено в смене № 34 · 21 октября 1896';
    if (el.inspector) el.inspector.dataset.item = spec.id;
    currentMetaKey = '';
  }

  function refreshInspector() {
    if (!currentSpec || !el.inspector || el.inspector.hidden) return;
    const spec = currentSpec;

    let st = null;
    try { st = typeof spec.getStatus === 'function' ? spec.getStatus() : null; } catch (err) { console.error('[inspector:status]', err); }
    st = st || { label: 'Готово к осмотру', tone: 'idle', progress: null };
    const tone = ['idle', 'working', 'hot', 'good'].includes(st.tone) ? st.tone : 'idle';
    if (el.inspectorStatus) el.inspectorStatus.dataset.tone = tone;
    if (el.inspectorStatusText) {
      const text = st.label || 'Готово к осмотру';
      if (el.inspectorStatusText.textContent !== text) el.inspectorStatusText.textContent = text;
    }
    const hasProgress = st.progress !== null && st.progress !== undefined && Number.isFinite(Number(st.progress));
    if (el.inspectorProgress) {
      el.inspectorProgress.hidden = !hasProgress;
      if (hasProgress) {
        const p = Math.round(clamp01(st.progress) * 100);
        if (el.inspectorProgressFill) el.inspectorProgressFill.style.width = p + '%';
        el.inspectorProgress.setAttribute('aria-valuenow', String(p));
      }
    }

    let meta = [];
    try { meta = typeof spec.getMeta === 'function' ? (spec.getMeta() || []) : []; } catch (err) { console.error('[inspector:meta]', err); }
    meta = Array.isArray(meta) ? meta.filter((row) => Array.isArray(row) && row.length >= 2) : [];
    const metaKey = JSON.stringify(meta);
    if (metaKey !== currentMetaKey && el.inspectorMeta) {
      currentMetaKey = metaKey;
      el.inspectorMeta.replaceChildren();
      el.inspectorMeta.hidden = meta.length === 0;
      for (const [label, value] of meta) {
        const row = document.createElement('div'); row.className = 'meta-row';
        const dt = document.createElement('dt'); dt.textContent = String(label);
        const dd = document.createElement('dd'); dd.textContent = String(value);
        row.append(dt, dd);
        el.inspectorMeta.append(row);
      }
    }

    let action = null;
    try { action = typeof spec.getAction === 'function' ? spec.getAction() : null; } catch (err) { console.error('[inspector:action]', err); }
    action = action || { label: 'Осмотреть', hint: '', run: () => {}, disabled: false };
    const disabled = !!(action.disabled || action.busy);
    if (el.inspectorAction) {
      el.inspectorAction.disabled = disabled;
      el.inspectorAction.setAttribute('aria-disabled', disabled ? 'true' : 'false');
      const use = el.inspectorAction.querySelector('.cta__ico use');
      if (use) {
        let icon = 'icon-play';
        const label = String(action.label || '');
        if (disabled) icon = 'icon-check';
        else if (/Остановить|Погасить|Вернуть/.test(label)) icon = 'icon-pause';
        else if (/Снять|Налить|Выпить/.test(label)) icon = 'icon-arrow';
        use.setAttribute('href', '#' + icon);
      }
    }
    if (el.inspectorActionLabel) {
      const label = String(action.label || 'Осмотреть');
      if (el.inspectorActionLabel.textContent !== label) el.inspectorActionLabel.textContent = label;
    }
    if (el.inspectorActionHint) {
      const hint = disabled ? '' : String(action.hint || '');
      if (el.inspectorActionHint.textContent !== hint) el.inspectorActionHint.textContent = hint;
    }

    let liveMeta = null;
    try { liveMeta = typeof spec.getLive === 'function' ? spec.getLive() : null; } catch (err) { /* ignore */ }
    if (liveMeta && el.inspectorFootnote) el.inspectorFootnote.textContent = liveMeta.footnote || el.inspectorFootnote.textContent;
  }

  function openInspector(spec) {
    if (!spec || !el.inspector) return;
    clearTimeout(closeInspectorTimer); closeInspectorTimer = 0;
    const wasOpen = !el.inspector.hidden && el.inspector.classList.contains('is-open');
    if (!wasOpen) {
      lastFocus = document.activeElement && document.activeElement !== body ? document.activeElement : null;
      currentSpec = spec;
      renderInspectorStatic(spec);
      nextFrame(() => { if (currentSpec === spec) el.inspector.classList.add('is-open'); });
    } else {
      currentSpec = spec;
      renderInspectorStatic(spec);
    }
    el.inspector.hidden = false;
    el.inspector.scrollTop = 0;
    body.classList.add('has-inspector');
    refreshInspector();
    applyHotspotStates();
  }

  function closeInspector() {
    if (!el.inspector) return;
    clearTimeout(closeInspectorTimer);
    el.inspector.classList.remove('is-open');
    body.classList.remove('has-inspector');
    currentSpec = null;
    applyHotspotStates();
    closeInspectorTimer = setTimeout(() => {
      if (el.inspector && !el.inspector.classList.contains('is-open')) el.inspector.hidden = true;
      closeInspectorTimer = 0;
    }, 280);
    if (lastFocus && lastFocus.isConnected && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
    lastFocus = null;
  }

  // ---------------------------------------------------------------------------
  // Журнал
  // ---------------------------------------------------------------------------
  function makeJournalEntry(entry) {
    const li = document.createElement('li');
    li.className = 'journal-entry';
    if (entry.tone) li.dataset.tone = String(entry.tone);
    const time = document.createElement('time');
    time.textContent = entry.time || '19:40';
    const p = document.createElement('p');
    p.textContent = entry.text || '';
    li.append(time, p);
    return li;
  }

  function renderJournal() {
    if (!el.journalList) return;
    el.journalList.replaceChildren();
    const items = journalLogs.slice().reverse();
    for (const entry of items) el.journalList.append(makeJournalEntry(entry));
  }

  function openJournal(entries) {
    if (!el.journalPanel) return;
    clearTimeout(closeJournalTimer); closeJournalTimer = 0;
    if (Array.isArray(entries)) journalLogs = entries.slice();
    renderJournal();
    el.journalPanel.hidden = false;
    body.classList.add('has-journal');
    nextFrame(() => { el.journalPanel.classList.add('is-open'); });
  }

  function appendJournal(entry) {
    journalLogs.push(entry);
    if (el.journalPanel && !el.journalPanel.hidden && el.journalPanel.classList.contains('is-open') && el.journalList) {
      el.journalList.prepend(makeJournalEntry(entry));
    }
  }

  function closeJournal() {
    if (!el.journalPanel) return;
    clearTimeout(closeJournalTimer);
    el.journalPanel.classList.remove('is-open');
    body.classList.remove('has-journal');
    closeJournalTimer = setTimeout(() => {
      if (el.journalPanel && !el.journalPanel.classList.contains('is-open')) el.journalPanel.hidden = true;
      closeJournalTimer = 0;
    }, 280);
  }

  // ---------------------------------------------------------------------------
  // Памятка
  // ---------------------------------------------------------------------------
  function openHelp() {
    if (!el.helpModal) return;
    clearTimeout(closeHelpTimer); closeHelpTimer = 0;
    prevHelpFocus = document.activeElement && document.activeElement !== body ? document.activeElement : el.btnHelp;
    el.helpModal.hidden = false;
    body.classList.add('is-help-open');
    nextFrame(() => {
      el.helpModal.classList.add('is-open');
      const dialog = el.helpModal.querySelector('.modal__dialog');
      if (dialog) {
        if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');
        setTimeout(() => { try { dialog.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }, 30);
      }
    });
  }

  function closeHelp() {
    if (!el.helpModal) return;
    clearTimeout(closeHelpTimer);
    el.helpModal.classList.remove('is-open');
    body.classList.remove('is-help-open');
    closeHelpTimer = setTimeout(() => {
      if (el.helpModal && !el.helpModal.classList.contains('is-open')) el.helpModal.hidden = true;
      closeHelpTimer = 0;
    }, 240);
    const target = prevHelpFocus && prevHelpFocus.isConnected ? prevHelpFocus : el.btnHelp;
    if (target && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
    prevHelpFocus = null;
  }

  function trapHelpFocus(ev) {
    if (ev.key !== 'Tab' || !el.helpModal || el.helpModal.hidden) return;
    const dialog = el.helpModal.querySelector('.modal__dialog');
    if (!dialog) return;
    const nodes = Array.from(dialog.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')).filter((n) => !n.disabled && n.offsetParent !== null);
    if (!nodes.length) { ev.preventDefault(); return; }
    const first = nodes[0], last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (ev.shiftKey) {
      if (active === first || !dialog.contains(active)) { ev.preventDefault(); last.focus(); }
    } else if (active === last || !dialog.contains(active)) {
      ev.preventDefault(); first.focus();
    }
  }

  // ---------------------------------------------------------------------------
  // Тосты
  // ---------------------------------------------------------------------------
  function dismissToast(node) {
    if (!node || node.dataset.leaving === '1') return;
    node.dataset.leaving = '1';
    node.classList.add('is-leaving');
    const timer = setTimeout(() => { if (node.parentNode) node.remove(); }, 360);
    toastTimers.set(node, timer);
  }

  function toast(text, tone = 'info', options = {}) {
    if (!el.toastRegion || !text) return null;
    const duration = Number(options.duration) || 3900;
    const existing = Array.from(el.toastRegion.children).filter((n) => n.dataset.leaving !== '1');
    while (existing.length >= 3) dismissToast(existing.shift());
    const node = document.createElement('div');
    node.className = 'toast';
    node.dataset.tone = ['info', 'good', 'hot', 'warn'].includes(tone) ? tone : 'info';
    const mark = document.createElement('span'); mark.className = 'toast__mark'; mark.setAttribute('aria-hidden', 'true');
    const span = document.createElement('span'); span.textContent = String(text);
    node.append(mark, span);
    el.toastRegion.append(node);
    setTimeout(() => { if (node.parentNode) dismissToast(node); }, Math.max(1200, duration - 360));
    return node;
  }

  // ---------------------------------------------------------------------------
  // События
  // ---------------------------------------------------------------------------
  function nextFrame(fn) { requestAnimationFrame(() => requestAnimationFrame(fn)); }

  if (el.btnGas) el.btnGas.addEventListener('click', () => emit('onToggleGas'));
  if (el.btnSound) el.btnSound.addEventListener('click', () => emit('onToggleSound'));
  if (el.btnMarkers) el.btnMarkers.addEventListener('click', () => emit('onToggleMarkers'));
  if (el.btnHelp) el.btnHelp.addEventListener('click', () => emit('onOpenHelp'));
  if (el.btnJournal) el.btnJournal.addEventListener('click', () => emit('onToggleJournal'));
  if (el.inspectorClose) el.inspectorClose.addEventListener('click', () => emit('onCloseInspector'));
  if (el.inspectorAction) el.inspectorAction.addEventListener('click', () => {
    if (!currentSpec || el.inspectorAction.disabled) return;
    emit('onAction', currentSpec.id);
  });
  if (el.journalClose) el.journalClose.addEventListener('click', () => emit('onCloseJournal'));
  if (el.helpModal) {
    el.helpModal.addEventListener('click', (ev) => {
      const closer = ev.target.closest ? ev.target.closest('[data-close-help]') : null;
      if (closer) emit('onCloseHelp');
    });
    el.helpModal.addEventListener('keydown', trapHelpFocus);
  }
  if (el.viewDock) {
    el.viewDock.addEventListener('click', (ev) => {
      const btn = ev.target.closest ? ev.target.closest('.dock-btn') : null;
      if (btn && btn.dataset.view) emit('onView', btn.dataset.view);
    });
  }

  // ---------------------------------------------------------------------------
  // Публичный API
  // ---------------------------------------------------------------------------
  function setSpecs(specs) {
    specMap.clear();
    const arr = specs && typeof specs.values === 'function' ? Array.from(specs.values()) : Array.from(specs || []);
    for (const spec of arr) if (spec && spec.id) specMap.set(spec.id, spec);
    buildHotspots();
    refreshHud();
  }

  return {
    setLoading, finishLoading, failLoading,
    setSpecs, refreshHud, setActiveView,
    updateHotspots, measureHotspots, refreshInspector, openInspector, closeInspector,
    openJournal, closeJournal, appendJournal,
    openHelp, closeHelp, toast,
    getSpec: (id) => specMap.get(id),
    getHotspotCount: () => hotspotEls.size,
    getCurrentSpec: () => currentSpec,
    isInspectorOpen: () => !!currentSpec,
    isJournalOpen: () => !!el.journalPanel && !el.journalPanel.hidden && el.journalPanel.classList.contains('is-open'),
    isHelpOpen: () => !!el.helpModal && !el.helpModal.hidden && el.helpModal.classList.contains('is-open'),
    elements: el,
  };
}
