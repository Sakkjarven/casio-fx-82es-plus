/* fx-82ES PLUS web edition — application state + UI wiring */
(function () {
  'use strict';
  const E = window.FXEngine, D = window.FXDisplay, K = window.FXKeypad;
  const I18N = window.FXI18n;
  const t = (key, vars) => (I18N ? I18N.t(key, vars) : key);
  const keyTitle = (title) => (I18N ? I18N.keyTitle(title) : (title && typeof title === 'object' ? title.en : title));
  const N = D.N;
  const $ = (id) => document.getElementById(id);
  const num = (ch) => N.num(ch);
  const digits = (s) => String(s).split('').map(num);
  const frac = (n, d) => { const f = N.frac(); f.num = n; f.den = d; return f; };
  const sqrt = (r) => N.sqrt(r);
  const wrap = (kind, name, arg) => N.wrap(kind, name, arg);
  const post = (op, arg) => N.post(op, arg);

  function freshVars() {
    const v = {};
    for (const k of ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y']) v[k] = E.CV_ZERO;
    return v;
  }

  const state = {
    expr: [],
    cursor: { path: [], index: 0 },
    viewingResult: false,
    result: null,
    ans: E.CV_ZERO,
    lastVal: E.CV_ZERO,
    memory: E.CV_ZERO,
    vars: freshVars(),
    angle: 'D',
    mixed: false,
    shift: false,
    alpha: false,
    hyp: false,
    stoPending: false,
    rclPending: false,
    history: [],
    historyPos: 0,
    powered: true,
  };

  // ---------------------------------------------------------------- DOM refs
  const lcd = $('lcd');
  const inputScroll = $('input-scroll');
  const inputLine = $('input-line');
  const resultScroll = $('result-scroll');
  const resultInner = $('result-inner');
  const stShift = $('st-shift'), stAlpha = $('st-alpha'), stHyp = $('st-hyp');
  const stM = $('st-m'), stSto = $('st-sto'), stAngle = $('st-angle'), stTri = $('st-tri');
  const toastEl = $('toast');
  const settingsBackdrop = $('settings-backdrop');
  const helpBackdrop = $('help-backdrop');
  const historyBackdrop = $('history-backdrop');
  const historyListEl = $('history-list');
  const historyEmptyEl = $('history-empty');
  const historyCountEl = $('history-count');
  const hotspotsEl = $('hotspots');
  const calculatorEl = $('calculator');
  const shellPicture = document.querySelector('.shell-picture');
  const hotEls = {};

  // ---------------------------------------------------------------- hotspots
  for (const k of K.KEYS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hotspot g-' + (k.group || 'fn');
    b.tabIndex = -1;
    b.style.left = (k.x / K.W * 100) + '%';
    b.style.top = (k.y / K.H * 100) + '%';
    b.style.width = (k.w / K.W * 100) + '%';
    b.style.height = (k.h / K.H * 100) + '%';
    b.style.setProperty('--key-r', k.r);
    b.title = keyTitle(k.title);
    b.setAttribute('aria-label', keyTitle(k.title));
    b.dataset.key = k.id;
    const cap = document.createElement('span');
    cap.className = 'cap-label';
    cap.textContent = k.cap || k.label;
    b.appendChild(cap);
    if (k.hint) {
      const hint = document.createElement('span');
      hint.className = 'cap-hint';
      hint.textContent = k.hint;
      b.appendChild(hint);
    }
    b.addEventListener('click', () => { pressKey(k.id); b.blur(); });
    hotspotsEl.appendChild(b);
    hotEls[k.id] = b;
  }

  function refreshKeyLabels() {
    for (const k of K.KEYS) {
      const el = hotEls[k.id];
      if (!el) continue;
      const title = keyTitle(k.title);
      el.title = title;
      el.setAttribute('aria-label', title);
    }
  }

  // ---------------------------------------------------------------- small UI helpers
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  function flashKey(id) {
    const el = hotEls[id];
    if (!el) return;
    el.classList.add('pressed');
    clearTimeout(el._ft);
    el._ft = setTimeout(() => el.classList.remove('pressed'), 125);
  }
  let nudgeTimer = null;
  function bump() {
    lcd.classList.remove('nudge');
    void lcd.offsetWidth;
    lcd.classList.add('nudge');
    clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(() => lcd.classList.remove('nudge'), 180);
  }
  function isZero(v) { return v.exact ? v.exact.isZero() : v.num() === 0; }

  // ---------------------------------------------------------------- LCD rendering
  let resultFresh = false;
  let resultFittedHTML = '';

  function renderStatus() {
    stShift.classList.toggle('on', state.shift);
    stAlpha.classList.toggle('on', state.alpha);
    stHyp.classList.toggle('on', state.hyp);
    stM.classList.toggle('on', !isZero(state.memory));
    const pending = state.stoPending ? 'STO' : state.rclPending ? 'RCL' : '';
    stSto.textContent = pending || 'STO';
    stSto.classList.toggle('on', !!pending);
    stAngle.textContent = state.angle;
    // ▲/▼ indicate available vertical movement between template slots
    // (fraction numerator/denominator, power base/exponent, root, logbase).
    stTri.textContent = (canMoveVertical('up') ? '▲' : '') + (canMoveVertical('down') ? '▼' : '');
    if (historyCountEl) historyCountEl.textContent = String(state.history.length);
  }

  function cloneCursor(cur) {
    return { path: cur.path.map(s => ({ nodeIdx: s.nodeIdx, slot: s.slot })), index: cur.index };
  }

  function cursorAtEndClone() {
    const cur = { path: [], index: 0 };
    let seq = state.expr;
    let last = seq[seq.length - 1];
    while (last) {
      const order = D.slotOrder(last);
      if (!order.length) break;
      const slot = order[order.length - 1];
      cur.path.push({ nodeIdx: seq.length - 1, slot });
      seq = D.getSlots(last)[slot];
      last = seq[seq.length - 1];
    }
    cur.index = seq.length;
    return cur;
  }

  // Whether ▲/▼ would actually move between template slots right now
  // (probed on a cloned cursor, so the real cursor is never mutated).
  function canMoveVertical(dir) {
    if (!state.expr.length) return false;
    const base = state.viewingResult ? cursorAtEndClone() : cloneCursor(state.cursor);
    if (!base.path.length) return false;
    return dir === 'up' ? D.moveUp(state.expr, base) : D.moveDown(state.expr, base);
  }

  function resetResultSizing() {
    resultInner.style.transform = 'none';
    resultInner.style.fontSize = '';
    resultInner.style.width = '';
    resultInner.style.minWidth = '';
    resultInner.style.flex = '';
    if (resultScroll) {
      resultScroll.style.overflowY = '';
      resultScroll.style.justifyContent = '';
    }
  }

  const RESULT_FLOOR = 0.62;
  function fitResult() {
    resetResultSizing();
    if (!resultScroll) return;
    if (!state.viewingResult || !state.result || state.result.error) return;
    const availW = resultScroll.clientWidth;
    const availH = resultScroll.clientHeight;
    if (availW <= 0 || availH <= 0) return;
    let scale = 1;
    for (let pass = 0; pass < 3; pass++) {
      const w = resultInner.scrollWidth;
      const h = resultInner.scrollHeight;
      if (!w || !h) return;
      const need = Math.min(1, availW / w, availH / h);
      if (need >= 0.995) break;
      const target = Math.max(RESULT_FLOOR, scale * need);
      if (target >= scale - 0.003) break;
      scale = target;
      // Shrink the font (not just a CSS transform) so layout width/height
      // really changes and the scroll area takes over past the floor.
      resultInner.style.fontSize = (scale * 100) + '%';
    }
    const w = resultInner.scrollWidth;
    const h = resultInner.scrollHeight;
    if (w > availW + 0.5 || h > availH + 0.5) {
      // Past the readable floor: stop shrinking and let #result-scroll scroll
      // the result instead of clipping it. flex: 0 0 auto keeps the flex item
      // at its natural size (the flex column would otherwise shrink it).
      resultInner.style.flex = '0 0 auto';
      resultInner.style.width = 'max-content';
      resultInner.style.minWidth = '100%';
      if (h > availH + 0.5) {
        // justify-content: flex-end would make the top unreachable when tall.
        resultScroll.style.overflowY = 'auto';
        resultScroll.style.justifyContent = 'flex-start';
      }
    }
  }

  function isRtl(el) {
    return el && getComputedStyle(el).direction === 'rtl';
  }

  // The result ends on the right. #result-scroll is an RTL scroller, where
  // scrollLeft 0 is the right edge and negative values scroll toward the left.
  function scrollResultToEnd() {
    if (!resultScroll) return;
    resultScroll.scrollLeft = isRtl(resultScroll) ? 0 : resultScroll.scrollWidth;
  }

  function scrollResultToStart() {
    if (!resultScroll) return;
    resultScroll.scrollLeft = isRtl(resultScroll) ? -resultScroll.scrollWidth : 0;
  }

  // A vertical mouse wheel over an overflowing result pans it horizontally,
  // so desktop users don't have to grab the thin scrollbar.
  if (resultScroll) {
    resultScroll.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (resultScroll.scrollWidth <= resultScroll.clientWidth + 1) return;
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      e.preventDefault();
      resultScroll.scrollLeft += (isRtl(resultScroll) ? -1 : 1) * e.deltaY;
    }, { passive: false });
  }

  function scrollCaretIntoView() {
    const caret = inputLine.querySelector('.caret');
    if (!caret) return;
    const sr = inputScroll.getBoundingClientRect();
    const cr = caret.getBoundingClientRect();
    if (!cr.width && !cr.height) return;
    const pad = 10;
    if (cr.left < sr.left + pad) inputScroll.scrollLeft -= (sr.left + pad - cr.left);
    else if (cr.right > sr.right - pad) inputScroll.scrollLeft += (cr.right - (sr.right - pad));
  }

  function render() {
    renderStatus();
    if (isDialogOpen(historyBackdrop)) renderHistoryList();
    if (!state.powered) {
      lcd.classList.add('off');
      return;
    }
    lcd.classList.remove('off');
    const hasResult = state.viewingResult;
    lcd.classList.toggle('has-result', hasResult);
    const editingEmpty = !hasResult && state.expr.length === 0;
    lcd.classList.toggle('preview-zero', editingEmpty);

    if (hasResult && state.result) {
      if (state.expr.length) {
        const fakeCursor = { path: [{ nodeIdx: -1, slot: '_' }], index: 0 };
        inputLine.innerHTML = D.renderEditor(state.expr, fakeCursor);
      } else {
        inputLine.innerHTML = '';
      }
      const r = state.result;
      if (r.error) {
        resultInner.innerHTML = r.error;
        resultFittedHTML = '';
        resetResultSizing();
        scrollResultToStart();
        resultFresh = false;
      } else {
        const html = D.formatResultHTML(r.val, r.mode, { mixed: state.mixed });
        const fresh = resultFresh || html !== resultFittedHTML;
        if (fresh) {
          resultInner.innerHTML = html;
          resultFittedHTML = html;
        }
        const prevScroll = resultScroll ? resultScroll.scrollLeft : 0;
        fitResult();
        // Only a new evaluation jumps to the end (where the result finishes);
        // unrelated renders and resizes keep the user's manual scroll position.
        if (fresh) scrollResultToEnd();
        else if (resultScroll) resultScroll.scrollLeft = prevScroll;
        resultFresh = false;
      }
      inputScroll.scrollLeft = inputScroll.scrollWidth;
    } else if (editingEmpty) {
      inputLine.innerHTML = D.renderEditor(state.expr, state.cursor);
      resultInner.innerHTML = '0';
      resultFittedHTML = '';
      resetResultSizing();
      scrollResultToStart();
      inputScroll.scrollLeft = 0;
    } else {
      inputLine.innerHTML = D.renderEditor(state.expr, state.cursor);
      resultInner.innerHTML = '';
      resultFittedHTML = '';
      resetResultSizing();
      scrollResultToStart();
      scrollCaretIntoView();
    }
  }

  // ---------------------------------------------------------------- cursor / input helpers
  function placeCursorAtEnd() {
    state.cursor.path = [];
    state.cursor.index = 0;
    let seq = state.expr;
    let last = seq[seq.length - 1];
    while (last) {
      const order = D.slotOrder(last);
      if (!order.length) break;
      const slot = order[order.length - 1];
      state.cursor.path.push({ nodeIdx: seq.length - 1, slot });
      seq = D.getSlots(last)[slot];
      last = seq[seq.length - 1];
    }
    state.cursor.index = seq.length;
  }

  function placeCursorAtRootEnd() {
    state.cursor.path = [];
    state.cursor.index = state.expr.length;
  }

  function beginInput(kind) {
    if (!state.viewingResult) {
      state.historyPos = state.history.length;
      return;
    }
    const hadError = !!(state.result && state.result.error);
    state.viewingResult = false;
    state.result = null;
    state.historyPos = state.history.length;
    if (kind === 'value') {
      state.expr = [];
      D.resetCursor(state.cursor);
    } else if (kind === 'operator' || kind === 'postfix') {
      if (!hadError) {
        state.expr = [N.ans()];
        D.resetCursor(state.cursor);
        state.cursor.index = 1;
      } else {
        state.expr = [];
        D.resetCursor(state.cursor);
      }
    } else if (kind === 'edit') {
      placeCursorAtEnd();
    }
  }

  function editorAction(fn, kind) {
    beginInput(kind || 'value');
    const ok = fn(state.expr, state.cursor);
    if (ok === false) bump();
    render();
  }

  function makeVarsForEval() {
    const v = Object.assign({}, state.vars);
    v.M = state.memory;
    return v;
  }

  // ---------------------------------------------------------------- evaluation
  function evaluateCurrent(pushHistory) {
    const ctx = E.createContext({ angle: state.angle, ans: state.ans, vars: makeVarsForEval() });
    try {
      let res;
      if (state.expr.length === 0) res = { val: E.CV_ZERO, hasDecimal: false };
      else res = E.evaluate(state.expr, ctx);
      const val = res.val;
      const n = val.num();
      if (typeof n !== 'number' || Number.isNaN(n) || !Number.isFinite(n)) throw E.mathError();
      let mode = res.hasDecimal ? 'decimal' : 'exact';
      if (mode === 'exact' && !D.exactAvailable(val, { mixed: state.mixed })) mode = 'decimal';
      state.result = { val, preferDecimal: res.hasDecimal, mode, error: null };
      state.ans = val;
      state.lastVal = val;
      if (pushHistory && state.expr.length) {
        state.history.push(D.deepClone(state.expr));
        if (state.history.length > 40) state.history.shift();
      }
      state.historyPos = state.history.length;
    } catch (err) {
      if (err && err.name === 'CalcError') state.result = { error: err.message };
      else { console.error(err); state.result = { error: 'Syntax ERROR' }; }
      state.historyPos = state.history.length;
    }
    state.viewingResult = true;
    resultFresh = true;
  }

  function getCurrentValue() {
    if (state.viewingResult && state.result && !state.result.error) return state.result.val;
    if (state.expr.length) {
      try {
        const ctx = E.createContext({ angle: state.angle, ans: state.ans, vars: makeVarsForEval() });
        return E.evaluate(state.expr, ctx).val;
      } catch (e) { return null; }
    }
    return state.ans;
  }

  function storeVar(name) {
    let val = null;
    if (state.viewingResult && state.result && !state.result.error) val = state.result.val;
    else if (state.expr.length) {
      try {
        const ctx = E.createContext({ angle: state.angle, ans: state.ans, vars: makeVarsForEval() });
        val = E.evaluate(state.expr, ctx).val;
      } catch (e) { val = null; }
    }
    if (!val) val = state.ans;
    if (name === 'M') state.memory = val;
    else state.vars[name] = val;
  }

  function recallVar(name) {
    editorAction((ex, cu) => D.insertVar(ex, cu, name), 'value');
  }

  function memoryAdd(sign) {
    if (!state.viewingResult) {
      if (state.expr.length) {
        evaluateCurrent(true);
        if (state.result && state.result.error) { render(); return; }
      } else {
        state.result = { val: state.ans, preferDecimal: false, mode: 'exact', error: null };
        state.viewingResult = true;
        if (!D.exactAvailable(state.ans, { mixed: state.mixed })) state.result.mode = 'decimal';
      }
    }
    const v = (state.result && !state.result.error) ? state.result.val : state.ans;
    state.memory = sign > 0 ? E.valAdd(state.memory, v) : E.valSub(state.memory, v);
    showToast(t(sign > 0 ? 'toast.memAdd' : 'toast.memSub'));
    render();
  }

  function toggleSD() {
    if (!state.viewingResult || !state.result) {
      if (state.expr.length) {
        evaluateCurrent(true);
        const r = state.result;
        if (r && !r.error && r.mode === 'decimal' && D.exactAvailable(r.val, { mixed: state.mixed })) r.mode = 'exact';
        render();
      }
      return;
    }
    const r = state.result;
    if (r.error) return;
    const opts = { mixed: state.mixed };
    if (r.mode === 'exact') r.mode = 'decimal';
    else if (D.exactAvailable(r.val, opts)) r.mode = 'exact';
    else showToast(t('toast.exactUnavailable'));
    render();
  }

  function toggleMixed() {
    state.mixed = !state.mixed;
    if (state.viewingResult && state.result && !state.result.error) {
      if (state.result.mode === 'exact' && !D.exactAvailable(state.result.val, { mixed: state.mixed })) {
        state.result.mode = 'decimal';
      }
    }
    showToast(t(state.mixed ? 'toast.mixedOn' : 'toast.mixedOff'));
    render();
  }

  function clearAll() {
    state.expr = [];
    D.resetCursor(state.cursor);
    state.viewingResult = false;
    state.result = null;
    state.shift = state.alpha = state.hyp = false;
    state.stoPending = state.rclPending = false;
    state.historyPos = state.history.length;
    render();
  }

  function clearMemoryAndHistory() {
    state.memory = E.CV_ZERO;
    state.vars = freshVars();
    state.history = [];
    state.historyPos = 0;
    state.ans = E.CV_ZERO;
    state.lastVal = E.CV_ZERO;
    showToast(t('toast.clr'));
    render();
  }

  function browseHistory(delta) {
    if (!state.history.length) return false;
    let pos = state.viewingResult ? state.history.length - 1 : state.historyPos;
    if (!state.viewingResult && pos > state.history.length) pos = state.history.length;
    let np = pos + delta;
    if (np < 0) return false;
    if (np >= state.history.length) {
      if (delta > 0) {
        state.historyPos = state.history.length;
        state.viewingResult = false;
        state.result = null;
        state.expr = [];
        D.resetCursor(state.cursor);
        return true;
      }
      return false;
    }
    state.historyPos = np;
    state.expr = D.deepClone(state.history[np]);
    state.viewingResult = false;
    state.result = null;
    placeCursorAtRootEnd();
    return true;
  }

  function factorCurrent() {
    const val = getCurrentValue();
    if (!val) { showToast(t('toast.factNone')); return; }
    const rf = E.rationalOf(val);
    if (!rf || !rf.isInt() || rf.n < 2n) { showToast(t('toast.factInt')); render(); return; }
    if (rf.n > 1000000000000n) { showToast(t('toast.factBig')); render(); return; }
    let n = Number(rf.n);
    const orig = n;
    const parts = [];
    let d = 2;
    while (d * d <= n) {
      if (n % d === 0) {
        let c = 0;
        while (n % d === 0) { n /= d; c++; }
        parts.push(c > 1 ? d + '^' + c : String(d));
      }
      d = d === 2 ? 3 : d + 2;
    }
    if (n > 1) parts.push(String(n));
    showToast(t('toast.fact') + ' ' + orig + ' = ' + parts.join(' × '));
    render();
  }

  // ---------------------------------------------------------------- skin / language
  const SKIN_KEY = 'fx82.skin';
  const SKINS = ['photo', 'minimal'];
  let skin = 'photo';

  function readSkin() {
    try {
      const s = localStorage.getItem(SKIN_KEY);
      return SKINS.indexOf(s) >= 0 ? s : 'photo';
    } catch (e) { return 'photo'; }
  }

  function applySkin(next, persist) {
    skin = SKINS.indexOf(next) >= 0 ? next : 'photo';
    document.documentElement.dataset.skin = skin;
    if (document.body) document.body.dataset.skin = skin;
    if (persist) {
      try { localStorage.setItem(SKIN_KEY, skin); } catch (e) { /* private mode */ }
    }
    for (const r of document.querySelectorAll('input[name="skin"]')) r.checked = (r.value === skin);
    if (calculatorEl) calculatorEl.setAttribute('aria-label', t(skin === 'minimal' ? 'aria.calcMinimal' : 'aria.calcPhoto'));
    if (shellPicture) {
      if (skin === 'minimal') shellPicture.setAttribute('aria-hidden', 'true');
      else shellPicture.removeAttribute('aria-hidden');
    }
  }

  function applyLanguage(lang, persist) {
    if (I18N) I18N.setLang(lang, persist);
    refreshKeyLabels();
    applySkin(skin, false);
    clearTimeout(toastTimer);
    toastEl.classList.remove('show');
    for (const r of document.querySelectorAll('input[name="lang"]')) r.checked = (r.value === (I18N ? I18N.getLang() : 'en'));
  }

  // ---------------------------------------------------------------- dialogs
  const DIALOGS = [
    { backdrop: settingsBackdrop, close: () => closeSettings() },
    { backdrop: helpBackdrop, close: () => closeHelp() },
    { backdrop: historyBackdrop, close: () => closeHistory() },
  ];
  let dialogOpener = null;

  function isDialogOpen(backdrop) { return !!backdrop && !backdrop.hidden; }

  function anyDialogOpen() {
    return isDialogOpen(settingsBackdrop) || isDialogOpen(helpBackdrop) || isDialogOpen(historyBackdrop);
  }

  function openDialog(backdrop, focusId) {
    for (const d of DIALOGS) {
      if (d.backdrop && d.backdrop !== backdrop) d.backdrop.hidden = true;
    }
    const active = document.activeElement;
    if (active && active !== document.body && typeof active.focus === 'function') dialogOpener = active;
    backdrop.hidden = false;
    const focusEl = focusId ? $(focusId) : null;
    if (focusEl) focusEl.focus();
  }

  function closeDialog(backdrop) {
    if (!backdrop) return;
    backdrop.hidden = true;
    if (dialogOpener && typeof dialogOpener.focus === 'function' && document.contains(dialogOpener)) {
      try { dialogOpener.focus(); } catch (e) { /* ignore */ }
    }
    dialogOpener = null;
  }

  function closeTopDialog() {
    if (isDialogOpen(settingsBackdrop)) { closeSettings(); return true; }
    if (isDialogOpen(helpBackdrop)) { closeHelp(); return true; }
    if (isDialogOpen(historyBackdrop)) { closeHistory(); return true; }
    return false;
  }

  // ---- settings
  function openSettings() {
    for (const r of document.querySelectorAll('input[name="angle"]')) r.checked = (r.value === state.angle);
    for (const r of document.querySelectorAll('input[name="mixed"]')) r.checked = ((r.value === '1') === state.mixed);
    for (const r of document.querySelectorAll('input[name="skin"]')) r.checked = (r.value === skin);
    for (const r of document.querySelectorAll('input[name="lang"]')) r.checked = (r.value === (I18N ? I18N.getLang() : 'en'));
    openDialog(settingsBackdrop, 'settings-close');
  }
  function closeSettings() {
    closeDialog(settingsBackdrop);
    render();
  }
  for (const r of document.querySelectorAll('input[name="angle"]')) {
    r.addEventListener('change', () => { if (r.checked) { state.angle = r.value; render(); } });
  }
  for (const r of document.querySelectorAll('input[name="mixed"]')) {
    r.addEventListener('change', () => { if (r.checked) { state.mixed = r.value === '1'; render(); } });
  }
  for (const r of document.querySelectorAll('input[name="skin"]')) {
    r.addEventListener('change', () => { if (r.checked) applySkin(r.value, true); });
  }
  for (const r of document.querySelectorAll('input[name="lang"]')) {
    r.addEventListener('change', () => { if (r.checked) applyLanguage(r.value, true); });
  }

  // ---- help
  function openHelp() { openDialog(helpBackdrop, 'help-close'); }
  function closeHelp() { closeDialog(helpBackdrop); }

  // ---- history
  const HISTORY_SHOW_MAX = 40;
  function renderHistoryList() {
    if (!historyListEl) return;
    const total = state.history.length;
    if (historyCountEl) historyCountEl.textContent = String(total);
    if (historyEmptyEl) historyEmptyEl.hidden = total > 0;
    const from = Math.max(0, total - HISTORY_SHOW_MAX);
    let html = '';
    for (let i = total - 1; i >= from; i--) {
      html += '<li><button type="button" data-history-index="' + i + '">' +
        D.renderSeq(state.history[i], null) + '</button></li>';
    }
    historyListEl.innerHTML = html;
  }

  function loadHistoryEntry(index) {
    const entry = state.history[index];
    if (!entry) return;
    state.expr = D.deepClone(entry);
    state.viewingResult = false;
    state.result = null;
    state.historyPos = index;
    state.shift = state.alpha = state.hyp = false;
    state.stoPending = state.rclPending = false;
    placeCursorAtRootEnd();
    closeHistory();
    render();
  }

  function clearHistoryOnly() {
    state.history = [];
    state.historyPos = 0;
    render();
    showToast(t('toast.historyCleared'));
  }

  function openHistory() {
    renderHistoryList();
    openDialog(historyBackdrop, 'history-close');
  }
  function closeHistory() { closeDialog(historyBackdrop); }

  if (historyListEl) {
    historyListEl.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button[data-history-index]') : null;
      if (!btn || !historyListEl.contains(btn)) return;
      const index = Number(btn.dataset.historyIndex);
      if (!Number.isInteger(index)) return;
      loadHistoryEntry(index);
    });
  }

  // ---- dialog buttons + backdrop clicks
  $('settings-open').addEventListener('click', openSettings);
  $('settings-close').addEventListener('click', closeSettings);
  $('settings-done').addEventListener('click', closeSettings);
  $('help-open').addEventListener('click', openHelp);
  $('help-close').addEventListener('click', closeHelp);
  $('help-done').addEventListener('click', closeHelp);
  $('history-open').addEventListener('click', openHistory);
  $('history-close').addEventListener('click', closeHistory);
  $('history-done').addEventListener('click', closeHistory);
  $('history-clear').addEventListener('click', clearHistoryOnly);
  for (const d of DIALOGS) {
    if (d.backdrop) d.backdrop.addEventListener('click', (e) => { if (e.target === d.backdrop) d.close(); });
  }

  // ---------------------------------------------------------------- key dispatch
  const VAR_BY_KEY = { neg: 'A', dms: 'B', hyp: 'C', sin: 'D', cos: 'E', tan: 'F', rparen: 'X', sd: 'Y', mplus: 'M' };

  function pressKey(id) {
    if (!K.KEY_BY_ID[id]) return;
    flashKey(id);
    if (!state.powered) {
      if (id === 'on' || id === 'ac') { state.powered = true; render(); }
      return;
    }
    if (id === 'shift') {
      state.shift = !state.shift; if (state.shift) state.alpha = false;
      state.stoPending = state.rclPending = false;
      render(); return;
    }
    if (id === 'alpha') {
      state.alpha = !state.alpha; if (state.alpha) state.shift = false;
      state.stoPending = state.rclPending = false;
      render(); return;
    }
    if (id === 'on') return;

    const wasShift = state.shift, wasAlpha = state.alpha;
    state.shift = false; state.alpha = false;

    // STO pending (Shift+RCL then variable key)
    if (state.stoPending) {
      state.stoPending = false;
      if (VAR_BY_KEY[id]) {
        storeVar(VAR_BY_KEY[id]);
        showToast(t('toast.saved', { name: VAR_BY_KEY[id] }));
        render();
        return;
      }
    }
    // RCL pending
    if (state.rclPending) {
      state.rclPending = false;
      if (VAR_BY_KEY[id]) { recallVar(VAR_BY_KEY[id]); return; }
    }

    // ALPHA combos
    if (wasAlpha) {
      if (VAR_BY_KEY[id]) { editorAction((ex, cu) => D.insertVar(ex, cu, VAR_BY_KEY[id]), 'value'); return; }
      if (id === 'sci') { editorAction((ex, cu) => D.insertConst(ex, cu, 'e'), 'value'); return; }
      if (id === 'dot') { showToast(t('toast.ranint')); render(); return; }
      showToast(t('toast.alphaNone'));
      render();
      return;
    }

    // SHIFT+AC = OFF
    if (wasShift && id === 'ac') {
      state.powered = false;
      state.shift = false;
      render();
      return;
    }

    switch (id) {
      case 'mode': openSettings(); return;
      case 'ac': clearAll(); return;
      case 'hyp': state.hyp = !state.hyp; render(); return;

      case 'del': {
        if (wasShift) { showToast(t('toast.ins')); render(); return; }
        if (state.viewingResult) {
          if (!state.expr.length) { clearAll(); return; }
          beginInput('edit');
        }
        const ok = D.backspace(state.expr, state.cursor);
        if (!ok) bump();
        render();
        return;
      }

      case 'pad-left':
      case 'pad-right': {
        const dir = id === 'pad-left' ? -1 : 1;
        if (state.viewingResult) {
          if (state.result && state.result.error) { clearAll(); return; }
          beginInput('edit');
        }
        const moved = dir < 0 ? D.moveLeft(state.expr, state.cursor) : D.moveRight(state.expr, state.cursor);
        if (!moved) bump();
        render();
        return;
      }

      case 'pad-up':
      case 'pad-down': {
        const up = id === 'pad-up';
        if (state.viewingResult) {
          if (!state.expr.length) { bump(); return; }
          // Leaving result view: enter the nearest (last) template slot so a
          // second press can move vertically to the paired slot.
          beginInput('edit');
          render();
          return;
        }
        const moved = up ? D.moveUp(state.expr, state.cursor) : D.moveDown(state.expr, state.cursor);
        if (!moved) bump();
        render();
        return;
      }

      case 'frac': editorAction((ex, cu) => D.insertFrac(ex, cu, wasShift), 'value'); return;
      case 'sqrt': editorAction((ex, cu) => wasShift ? D.insertCbrt(ex, cu) : D.insertSqrt(ex, cu), 'value'); return;
      case 'pow': editorAction((ex, cu) => wasShift ? D.insertNroot(ex, cu) : D.insertPow(ex, cu), 'value'); return;
      case 'sq': editorAction((ex, cu) => D.insertPost(ex, cu, 'sq'), 'postfix'); return;
      case 'cube': editorAction((ex, cu) => D.insertPost(ex, cu, 'cube'), 'postfix'); return;
      case 'inv': editorAction((ex, cu) => D.insertPost(ex, cu, wasShift ? 'fact' : 'inv'), 'postfix'); return;
      case 'abs': editorAction((ex, cu) => D.insertAbs(ex, cu), 'value'); return;
      case 'logbox': editorAction((ex, cu) => D.insertLogbase(ex, cu), 'value'); return;
      case 'log': editorAction((ex, cu) => wasShift ? D.insertTenPow(ex, cu) : D.insertFunc(ex, cu, 'log'), 'value'); return;
      case 'ln': editorAction((ex, cu) => wasShift ? D.insertEPow(ex, cu) : D.insertFunc(ex, cu, 'ln'), 'value'); return;

      case 'sin': case 'cos': case 'tan': {
        const base = id;
        const name = wasShift ? (state.hyp ? 'a' + base + 'h' : 'a' + base) : (state.hyp ? base + 'h' : base);
        state.hyp = false;
        editorAction((ex, cu) => D.insertFunc(ex, cu, name), 'value');
        return;
      }

      case 'lparen':
        if (wasShift) editorAction((ex, cu) => D.insertPost(ex, cu, 'pct'), 'postfix');
        else editorAction((ex, cu) => D.insertParen(ex, cu), 'value');
        return;

      case 'rparen':
        if (wasShift) { showToast(t('toast.comma')); render(); return; }
        editorAction((ex, cu) => D.closeParen(ex, cu), 'edit');
        return;

      case 'rcl':
        if (wasShift) { state.stoPending = true; state.rclPending = false; }
        else { state.rclPending = true; state.stoPending = false; }
        render();
        return;

      case 'mplus':
        memoryAdd(wasShift ? -1 : 1);
        return;

      case 'eng': {
        if (!state.viewingResult || !state.result || state.result.error) { showToast(t('toast.pressEq')); render(); return; }
        if (wasShift) {
          const opts = { mixed: state.mixed };
          state.result.mode = (state.result.preferDecimal || !D.exactAvailable(state.result.val, opts)) ? 'decimal' : 'exact';
        } else {
          state.result.mode = 'eng';
        }
        render();
        return;
      }

      case 'sd':
        if (wasShift) toggleMixed(); else toggleSD();
        return;

      case 'dms':
        if (wasShift) { factorCurrent(); return; }
        showToast(t('toast.dms'));
        render();
        return;

      case 'sci':
        editorAction((ex, cu) => wasShift ? D.insertConst(ex, cu, 'π') : D.insertSci(ex, cu), 'value');
        return;

      case 'ans':
        if (wasShift) { showToast(t('toast.drg')); render(); return; }
        editorAction((ex, cu) => D.insertAns(ex, cu), 'value');
        return;

      case 'dot':
        if (wasShift) editorAction((ex, cu) => D.insertRan(ex, cu), 'value');
        else editorAction((ex, cu) => D.insertNumChar(ex, cu, '.'), 'value');
        return;

      case 'd0': case 'd1': case 'd2': case 'd3': case 'd4':
      case 'd5': case 'd6': case 'd7': case 'd8': case 'd9': {
        const digit = id[1];
        if (wasShift) {
          if (id === 'd0') { editorAction((ex, cu) => D.insertFunc(ex, cu, 'Rnd'), 'value'); return; }
          if (id === 'd9') { clearMemoryAndHistory(); return; }
          if (id === 'd1') { showToast(t('toast.stat')); render(); return; }
        }
        editorAction((ex, cu) => D.insertNumChar(ex, cu, digit), 'value');
        return;
      }

      case 'add': case 'sub': case 'mul': case 'div': {
        if (wasShift) {
          if (id === 'mul') { editorAction((ex, cu) => D.insertOp(ex, cu, 'P'), 'operator'); return; }
          if (id === 'div') { editorAction((ex, cu) => D.insertOp(ex, cu, 'C'), 'operator'); return; }
          showToast(t(id === 'add' ? 'toast.pol' : 'toast.rec'));
          render();
          return;
        }
        const opMap = { add: '+', sub: '-', mul: '*', div: '/' };
        editorAction((ex, cu) => D.insertOp(ex, cu, opMap[id]), 'operator');
        return;
      }

      case 'eq':
        if (state.viewingResult) return;
        evaluateCurrent(true);
        render();
        return;

      default:
        return;
    }
  }

  // ---------------------------------------------------------------- examples
  const EXAMPLES = {
    screen: () => [
      frac([num('3'), sqrt([num('3')])], [num('2')]),
      N.op('+'),
      frac([sqrt([num('2')])], [num('3')]),
    ],
    fractions: () => [frac([num('1')], [num('2')]), N.op('+'), frac([num('1')], [num('3')])],
    nested: () => [frac([frac([num('1')], [num('2')])], [frac([num('3')], [num('4')])])],
    powers: () => [N.pow([num('2')], digits('10')), N.op('+'), sqrt(digits('12'))],
    trig: () => [
      post('sq', [wrap('func', 'sin', digits('30'))]),
      N.op('+'),
      post('sq', [wrap('func', 'cos', digits('30'))]),
    ],
    square: () => [post('sq', [wrap('paren', '', [num('1'), N.op('+'), sqrt([num('2')])])])],
  };

  function loadExample(name) {
    const fn = EXAMPLES[name];
    if (!fn) return;
    if (name === 'trig') state.angle = 'D';
    state.expr = fn();
    state.viewingResult = false;
    state.result = null;
    state.shift = state.alpha = state.hyp = false;
    state.stoPending = state.rclPending = false;
    placeCursorAtEnd();
    evaluateCurrent(true);
    render();
  }
  for (const btn of document.querySelectorAll('.chip[data-example]')) {
    btn.addEventListener('click', () => { closeHelp(); loadExample(btn.dataset.example); btn.blur(); });
  }

  // ---------------------------------------------------------------- keyboard
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (anyDialogOpen()) {
      if (e.key === 'Escape') { e.preventDefault(); closeTopDialog(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault();
      return;
    }
    if (e.key === 'F1') { e.preventDefault(); openHelp(); return; }
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const k = e.key;
    let handled = true;
    if (k.length === 1 && k >= '0' && k <= '9') pressKey('d' + k);
    else if (k === '.' || k === ',') pressKey('dot');
    else if (k === '+') pressKey('add');
    else if (k === '-') pressKey('sub');
    else if (k === '*' || k === 'x' || k === 'X') pressKey('mul');
    else if (k === '/') pressKey('div');
    else if (k === '^') pressKey('pow');
    else if (k === '(') pressKey('lparen');
    else if (k === ')') pressKey('rparen');
    else if (k === 'Enter' || k === '=') pressKey('eq');
    else if (k === 'Backspace') pressKey('del');
    else if (k === 'Delete' || k === 'Escape') pressKey('ac');
    else if (k === 'ArrowLeft') pressKey('pad-left');
    else if (k === 'ArrowRight') pressKey('pad-right');
    else if (k === 'ArrowUp') pressKey('pad-up');
    else if (k === 'ArrowDown') pressKey('pad-down');
    else if (k === 'r' || k === 'R') pressKey('sqrt');
    else if (k === 'q' || k === 'Q') pressKey('sq');
    else if (k === 'f' || k === 'F') pressKey('frac');
    else if (k === 'p' || k === 'P') { pressKey('shift'); pressKey('sci'); }
    else if (k === 'e' || k === 'E') { pressKey('alpha'); pressKey('sci'); }
    else if (k === 's' || k === 'S') pressKey('sin');
    else if (k === 'c' || k === 'C') pressKey('cos');
    else if (k === 't' || k === 'T') pressKey('tan');
    else if (k === 'l' || k === 'L') pressKey('log');
    else if (k === 'n' || k === 'N') pressKey('ln');
    else if (k === '!') { pressKey('shift'); pressKey('inv'); }
    else if (k === '%') { pressKey('shift'); pressKey('lparen'); }
    else if (k === 'a' || k === 'A') pressKey('ans');
    else if (k === 'h' || k === 'H') pressKey('hyp');
    else handled = false;
    if (handled) e.preventDefault();
  });

  // ---------------------------------------------------------------- resize
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => render(), 80);
  });

  // ---------------------------------------------------------------- debug / tests hook
  window.__fx = {
    state, pressKey, loadExample, evaluateCurrent, render,
    get inputHTML() { return inputLine.innerHTML; },
    get resultHTML() { return resultInner.innerHTML; },
    get lcdText() { return lcd.innerText; },
    get toast() { return toastEl.textContent; },
    get skin() { return skin; },
    get lang() { return I18N ? I18N.getLang() : 'en'; },
    get historyCount() { return state.history.length; },
    get activeDialog() {
      if (isDialogOpen(settingsBackdrop)) return 'settings';
      if (isDialogOpen(helpBackdrop)) return 'help';
      if (isDialogOpen(historyBackdrop)) return 'history';
      return null;
    },
  };

  // init (skin/language are applied before the first render to avoid a flash)
  applySkin(readSkin(), false);
  applyLanguage(I18N ? I18N.getLang() : 'en', false);
  render();
})();
