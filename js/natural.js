/* fx-82ES PLUS web edition — natural display: editor model + HTML rendering
 * Works in browser (window.FXDisplay) and Node (module.exports).
 */
(function (global) {
  'use strict';

  let E = global.FXEngine;
  if (!E && typeof require !== 'undefined') E = require('./engine.js');

  const FUNC_LABEL = {
    sin: 'sin', cos: 'cos', tan: 'tan',
    asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹',
    sinh: 'sinh', cosh: 'cosh', tanh: 'tanh',
    asinh: 'sinh⁻¹', acosh: 'cosh⁻¹', atanh: 'tanh⁻¹',
    ln: 'ln', log: 'log', Rnd: 'Rnd',
  };

  // ---------------------------------------------------------------- node constructors
  const N = {
    num: (ch) => ({ t: 'num', ch }),
    op: (op) => ({ t: 'op', op }),
    cnst: (c) => ({ t: 'const', c }),
    ans: () => ({ t: 'ans' }),
    vari: (v) => ({ t: 'var', v }),
    frac: () => ({ t: 'frac', num: [], den: [] }),
    mixed: () => ({ t: 'mixed', whole: [], num: [], den: [] }),
    pow: (base = [], exp = []) => ({ t: 'pow', base, exp }),
    sqrt: (rad = []) => ({ t: 'sqrt', rad }),
    cbrt: (rad = []) => ({ t: 'cbrt', rad }),
    nroot: (n = [], rad = []) => ({ t: 'nroot', n, rad }),
    logbase: (base = [], arg = []) => ({ t: 'logbase', base, arg }),
    wrap: (kind, name, arg = []) => ({ t: 'wrap', kind, name, arg }),
    post: (op, arg = []) => ({ t: 'post', op, arg }),
    ran: () => ({ t: 'ran' }),
  };

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function getSlots(node) {
    switch (node.t) {
      case 'frac': return { num: node.num, den: node.den };
      case 'mixed': return { whole: node.whole, num: node.num, den: node.den };
      case 'pow': return { base: node.base, exp: node.exp };
      case 'sqrt': case 'cbrt': return { rad: node.rad };
      case 'nroot': return { n: node.n, rad: node.rad };
      case 'logbase': return { base: node.base, arg: node.arg };
      case 'wrap': case 'post': return { arg: node.arg };
      default: return null;
    }
  }
  function slotOrder(node) {
    switch (node.t) {
      case 'frac': return ['num', 'den'];
      case 'mixed': return ['whole', 'num', 'den'];
      case 'pow': return ['base', 'exp'];
      case 'sqrt': case 'cbrt': return ['rad'];
      case 'nroot': return ['n', 'rad'];
      case 'logbase': return ['base', 'arg'];
      case 'wrap': case 'post': return ['arg'];
      default: return [];
    }
  }
  function firstSlot(node) { const o = slotOrder(node); return o.length ? o[0] : null; }
  function lastSlot(node) { const o = slotOrder(node); return o.length ? o[o.length - 1] : null; }

  function isValueNode(n) {
    return !!n && (n.t === 'num' || n.t === 'const' || n.t === 'ans' || n.t === 'var' || n.t === 'ran' ||
      n.t === 'frac' || n.t === 'mixed' || n.t === 'pow' || n.t === 'sqrt' || n.t === 'cbrt' ||
      n.t === 'nroot' || n.t === 'logbase' || n.t === 'wrap' || n.t === 'post');
  }

  // cursor path: [{nodeIdx, slot}, ...]; index applies to innermost sequence
  function resolve(expr, cursor) {
    let seq = expr;
    const chain = [];
    for (const step of cursor.path) {
      const node = seq[step.nodeIdx];
      const slots = getSlots(node);
      chain.push({ node, slot: step.slot, parentSeq: seq, nodeIdx: step.nodeIdx });
      seq = slots[step.slot];
    }
    return { seq, chain };
  }

  function resetCursor(cursor) { cursor.path = []; cursor.index = 0; }

  function insertNode(expr, cursor, node) {
    const { seq } = resolve(expr, cursor);
    seq.splice(cursor.index, 0, node);
    cursor.index++;
    return true;
  }

  function insertTemplate(expr, cursor, node, slot) {
    const { seq } = resolve(expr, cursor);
    seq.splice(cursor.index, 0, node);
    cursor.path.push({ nodeIdx: cursor.index, slot });
    cursor.index = 0;
    return true;
  }

  // Move previous value (whole number literal or single atom) into a new node built by makeNode(nodes)
  function wrapPrev(expr, cursor, makeNode) {
    const { seq, chain } = resolve(expr, cursor);
    const idx = cursor.index;
    if (idx === 0) return null;
    const prev = seq[idx - 1];
    if (!(prev.t === 'num' || isValueNode(prev))) return null;
    let start = idx - 1;
    if (prev.t === 'num') {
      while (start > 0 && seq[start - 1].t === 'num') start--;
    }
    // Casio's (−) key belongs to the number: (−3)² = 9
    if (start > 0 && seq[start - 1].t === 'op' && seq[start - 1].op === 'neg') start--;
    const moved = seq.splice(start, idx - start);
    const node = makeNode(moved);
    seq.splice(start, 0, node);
    return { chain, seq, nodeIdx: start, node };
  }

  function insertNumChar(expr, cursor, ch) {
    const { seq } = resolve(expr, cursor);
    if (ch === '.') {
      for (let j = cursor.index - 1; j >= 0 && seq[j].t === 'num'; j--) {
        if (seq[j].ch === '.') return false;
      }
    }
    seq.splice(cursor.index, 0, N.num(ch));
    cursor.index++;
    return true;
  }

  function insertOp(expr, cursor, op) {
    const { seq } = resolve(expr, cursor);
    if (cursor.index > 0) {
      const prev = seq[cursor.index - 1];
      if (prev.t === 'op' && ['+', '-', '*', '/', 'P', 'C'].includes(prev.op)) {
        prev.op = op;
        return true;
      }
    }
    if (cursor.index === 0 && seq.length === 0 && op === '-') {
      seq.splice(0, 0, N.op('neg'));
      cursor.index = 1;
      return true;
    }
    seq.splice(cursor.index, 0, N.op(op));
    cursor.index++;
    return true;
  }

  function insertConst(expr, cursor, c) { return insertNode(expr, cursor, N.cnst(c)); }
  function insertAns(expr, cursor) { return insertNode(expr, cursor, N.ans()); }
  function insertVar(expr, cursor, v) { return insertNode(expr, cursor, N.vari(v)); }
  function insertRan(expr, cursor) { return insertNode(expr, cursor, N.ran()); }
  function insertParen(expr, cursor) { return insertTemplate(expr, cursor, N.wrap('paren', '', []), 'arg'); }
  function insertAbs(expr, cursor) { return insertTemplate(expr, cursor, N.wrap('abs', 'Abs', []), 'arg'); }
  function insertFunc(expr, cursor, name) { return insertTemplate(expr, cursor, N.wrap('func', name, []), 'arg'); }
  function insertFrac(expr, cursor, mixed) {
    if (mixed) return insertTemplate(expr, cursor, N.mixed(), 'whole');
    return insertTemplate(expr, cursor, N.frac(), 'num');
  }
  function insertPowTemplate(expr, cursor, baseNodes) {
    const node = N.pow(baseNodes || [], []);
    const { seq } = resolve(expr, cursor);
    seq.splice(cursor.index, 0, node);
    const slot = baseNodes && baseNodes.length ? 'exp' : 'base';
    cursor.path.push({ nodeIdx: cursor.index, slot });
    cursor.index = 0;
    return true;
  }
  function insertPow(expr, cursor) {
    // if previous value exists -> wrap it as base and move cursor to exponent
    const wrapped = wrapPrev(expr, cursor, (nodes) => N.pow(nodes, []));
    if (wrapped) {
      const { chain, seq, nodeIdx } = wrapped;
      // enter exponent slot
      cursor.path = chain.map(c => ({ nodeIdx: c.nodeIdx, slot: c.slot }));
      cursor.path.push({ nodeIdx, slot: 'exp' });
      cursor.index = 0;
      return true;
    }
    // nothing to wrap: empty template, cursor to base
    const { seq } = resolve(expr, cursor);
    if (seq.length > 0 && !isValueNode(seq[cursor.index - 1])) return false;
    seq.splice(cursor.index, 0, N.pow([], []));
    cursor.path.push({ nodeIdx: cursor.index, slot: 'base' });
    cursor.index = 0;
    return true;
  }
  function insertTenPow(expr, cursor) {
    const node = N.pow([N.num('1'), N.num('0')], []);
    return insertTemplate(expr, cursor, node, 'exp');
  }
  function insertEPow(expr, cursor) {
    const node = N.pow([N.cnst('e')], []);
    return insertTemplate(expr, cursor, node, 'exp');
  }
  function insertSci(expr, cursor) {
    // ×10^▯
    const { seq } = resolve(expr, cursor);
    const idx = cursor.index;
    // if previous token is an operator, replace it with ×
    if (idx > 0 && seq[idx - 1].t === 'op' && ['+', '-', '*', '/', 'P', 'C'].includes(seq[idx - 1].op)) {
      seq[idx - 1].op = '*';
      seq.splice(idx, 0, N.pow([N.num('1'), N.num('0')], []));
      cursor.path.push({ nodeIdx: idx, slot: 'exp' });
      cursor.index = 0;
      return true;
    }
    seq.splice(idx, 0, N.op('*'), N.pow([N.num('1'), N.num('0')], []));
    cursor.path.push({ nodeIdx: idx + 1, slot: 'exp' });
    cursor.index = 0;
    return true;
  }
  function insertSqrt(expr, cursor) { return insertTemplate(expr, cursor, N.sqrt([]), 'rad'); }
  function insertCbrt(expr, cursor) { return insertTemplate(expr, cursor, N.cbrt([]), 'rad'); }
  function insertNroot(expr, cursor) { return insertTemplate(expr, cursor, N.nroot([], []), 'n'); }
  function insertLogbase(expr, cursor) { return insertTemplate(expr, cursor, N.logbase([], []), 'base'); }

  // postfix: sq, cube, inv, fact, pct — wraps previous value, cursor stays after
  function insertPost(expr, cursor, op) {
    const wrapped = wrapPrev(expr, cursor, (nodes) => N.post(op, nodes));
    if (!wrapped) return false;
    cursor.index = wrapped.nodeIdx + 1;
    return true;
  }

  function backspace(expr, cursor) {
    const { seq, chain } = resolve(expr, cursor);
    if (cursor.index > 0) {
      seq.splice(cursor.index - 1, 1);
      cursor.index--;
      return true;
    }
    if (chain.length > 0) {
      const top = chain[chain.length - 1];
      if (seq.length === 0) {
        top.parentSeq.splice(top.nodeIdx, 1);
        cursor.path.pop();
        cursor.index = top.nodeIdx;
        return true;
      }
      cursor.path.pop();
      cursor.index = top.nodeIdx;
      return true;
    }
    return false;
  }

  // ")" — leave innermost wrap (paren/function)
  function closeParen(expr, cursor) {
    const { chain } = resolve(expr, cursor);
    for (let i = chain.length - 1; i >= 0; i--) {
      if (chain[i].node.t === 'wrap') {
        cursor.path = cursor.path.slice(0, i);
        cursor.index = chain[i].nodeIdx + 1;
        return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- movement
  function moveLeft(expr, cursor) {
    const { seq, chain } = resolve(expr, cursor);
    if (cursor.index > 0) {
      const node = seq[cursor.index - 1];
      const last = lastSlot(node);
      if (last) {
        cursor.path.push({ nodeIdx: cursor.index - 1, slot: last });
        cursor.index = getSlots(node)[last].length;
        return true;
      }
      cursor.index--;
      return true;
    }
    if (chain.length > 0) {
      const top = chain[chain.length - 1];
      const order = slotOrder(top.node);
      const pos = order.indexOf(top.slot);
      if (pos > 0) {
        const prevSlot = order[pos - 1];
        cursor.path.pop();
        cursor.path.push({ nodeIdx: top.nodeIdx, slot: prevSlot });
        cursor.index = getSlots(top.node)[prevSlot].length;
        return true;
      }
      cursor.path.pop();
      cursor.index = top.nodeIdx;
      return true;
    }
    return false;
  }

  function moveRight(expr, cursor) {
    const { seq, chain } = resolve(expr, cursor);
    if (cursor.index < seq.length) {
      const node = seq[cursor.index];
      const first = firstSlot(node);
      if (first) {
        cursor.path.push({ nodeIdx: cursor.index, slot: first });
        cursor.index = 0;
        return true;
      }
      cursor.index++;
      return true;
    }
    if (chain.length > 0) {
      const top = chain[chain.length - 1];
      const order = slotOrder(top.node);
      const pos = order.indexOf(top.slot);
      if (pos < order.length - 1) {
        const nextSlot = order[pos + 1];
        cursor.path.pop();
        cursor.path.push({ nodeIdx: top.nodeIdx, slot: nextSlot });
        cursor.index = 0;
        return true;
      }
      cursor.path.pop();
      cursor.index = top.nodeIdx + 1;
      return true;
    }
    return false;
  }

  const DOWN_MAP = {
    frac: { num: 'den' },
    mixed: { whole: 'num', num: 'den' },
    pow: { base: 'exp' },
    nroot: { n: 'rad' },
    logbase: { base: 'arg' },
  };
  const UP_MAP = {
    frac: { den: 'num' },
    mixed: { den: 'num', num: 'whole' },
    pow: { exp: 'base' },
    nroot: { rad: 'n' },
    logbase: { arg: 'base' },
  };

  function moveVertical(expr, cursor, dir) {
    const { chain, seq } = resolve(expr, cursor);
    if (chain.length === 0) return false;
    const top = chain[chain.length - 1];
    const map = dir === 'down' ? DOWN_MAP : UP_MAP;
    const target = map[top.node.t] && map[top.node.t][top.slot];
    if (!target) return false;
    const slotSeq = getSlots(top.node)[target];
    const newIndex = Math.min(cursor.index, slotSeq.length);
    cursor.path[cursor.path.length - 1] = { nodeIdx: top.nodeIdx, slot: target };
    cursor.index = newIndex;
    return true;
  }
  function moveDown(expr, cursor) { return moveVertical(expr, cursor, 'down'); }
  function moveUp(expr, cursor) { return moveVertical(expr, cursor, 'up'); }

  // ---------------------------------------------------------------- editor rendering
  const CARET_THIN = '<span class="caret"></span>';
  const CARET_BLOCK = '<span class="caret caret-block"></span>';

  function renderNode(node, cur) {
    const slot = (name, seq) => renderSeq(seq, (cur && cur.slot === name) ? { path: cur.path, index: cur.index } : null);
    switch (node.t) {
      case 'num': return node.ch;
      case 'op': {
        const map = { '+': '+', '-': '−', '*': '×', '/': '÷', 'neg': '−', 'P': 'P', 'C': 'C' };
        const cls = (node.op === 'P' || node.op === 'C') ? 'op fnop' : 'op';
        return `<span class="${cls}">${map[node.op] || node.op}</span>`;
      }
      case 'const': return `<span class="tk const">${node.c}</span>`;
      case 'var': return `<span class="tk var">${node.v}</span>`;
      case 'ans': return `<span class="tk ans">Ans</span>`;
      case 'ran': return `<span class="tk ans">Ran#</span>`;
      case 'frac':
        return `<span class="frac"><span class="num">${slot('num', node.num)}</span><span class="den">${slot('den', node.den)}</span></span>`;
      case 'mixed':
        return `<span class="mixed"><span class="whole">${slot('whole', node.whole)}</span><span class="frac"><span class="num">${slot('num', node.num)}</span><span class="den">${slot('den', node.den)}</span></span></span>`;
      case 'pow':
        return `<span class="pow"><span class="pbase">${slot('base', node.base)}</span><sup class="pexp">${slot('exp', node.exp)}</sup></span>`;
      case 'sqrt':
        return `<span class="sqrt"><span class="radical">√</span><span class="radicand">${slot('rad', node.rad)}</span></span>`;
      case 'cbrt':
        return `<span class="sqrt cbrt"><sup class="rootidx">3</sup><span class="radical">√</span><span class="radicand">${slot('rad', node.rad)}</span></span>`;
      case 'nroot':
        return `<span class="sqrt nroot"><sup class="rootidx">${slot('n', node.n)}</sup><span class="radical">√</span><span class="radicand">${slot('rad', node.rad)}</span></span>`;
      case 'logbase':
        return `<span class="logbase"><span class="fn">log</span><sub class="lbase">${slot('base', node.base)}</sub><span class="larg">${slot('arg', node.arg)}</span></span>`;
      case 'wrap': {
        if (node.kind === 'paren') {
          return `<span class="wrap paren"><span class="lp">(</span>${slot('arg', node.arg)}<span class="rp">)</span></span>`;
        }
        const label = node.kind === 'abs' ? 'Abs' : (FUNC_LABEL[node.name] || node.name);
        return `<span class="wrap func"><span class="fn">${label}</span><span class="lp">(</span>${slot('arg', node.arg)}<span class="rp">)</span></span>`;
      }
      case 'post': {
        let suffix;
        switch (node.op) {
          case 'sq': suffix = '<sup class="postsup">2</sup>'; break;
          case 'cube': suffix = '<sup class="postsup">3</sup>'; break;
          case 'inv': suffix = '<sup class="postsup">−1</sup>'; break;
          case 'fact': suffix = '<span class="postsym">!</span>'; break;
          case 'pct': suffix = '<span class="postsym">%</span>'; break;
          default: suffix = '';
        }
        return `<span class="post">${slot('arg', node.arg)}${suffix}</span>`;
      }
      default:
        return '';
    }
  }

  function renderSeq(seq, cur) {
    const active = !!(cur && cur.path.length === 0);
    const idx = active ? cur.index : -1;
    if (seq.length === 0) {
      return cur ? CARET_BLOCK : '<span class="ghost"></span>';
    }
    let html = '';
    for (let i = 0; i < seq.length; i++) {
      if (active && i === idx) html += CARET_THIN;
      let child = null;
      if (cur && cur.path.length > 0 && cur.path[0].nodeIdx === i) {
        child = { slot: cur.path[0].slot, path: cur.path.slice(1), index: cur.index };
      }
      html += renderNode(seq[i], child);
    }
    if (active && idx === seq.length) html += CARET_THIN;
    return html;
  }

  function renderEditor(expr, cursor) {
    return renderSeq(expr, { path: cursor.path, index: cursor.index });
  }

  // ---------------------------------------------------------------- result formatting
  function parseKey(k) {
    const i = k.indexOf('|');
    return { piExp: Number(k.slice(0, i)), rad: BigInt(k.slice(i + 1)) };
  }
  function fmtExp(n) { return n < 0 ? '−' + Math.abs(n) : String(n); }

  function decimalHTML(x) {
    const p = E.decimalParts(x);
    let out;
    if (p.isSci) out = p.mantissa + '×10<sup class="pexp">' + fmtExp(p.exp) + '</sup>';
    else out = p.plain;
    return (p.neg ? '−' : '') + out;
  }

  function engHTML(x) {
    if (typeof x !== 'number' || Number.isNaN(x) || !Number.isFinite(x)) return 'Math ERROR';
    if (x === 0) return '0';
    const neg = x < 0;
    x = Math.abs(x);
    let e = Math.floor(Math.log10(x));
    let k = Math.floor(e / 3) * 3;
    let m = x / Math.pow(10, k);
    let ms = Number(m.toPrecision(10));
    if (ms >= 1000) { ms /= 1000; k += 3; }
    let s = String(ms);
    if (s.includes('e') || s.includes('E')) {
      const p = E.decimalParts(ms);
      s = p.plain || (p.mantissa + '×10^' + p.exp);
    }
    if (k === 0) return (neg ? '−' : '') + s;
    return (neg ? '−' : '') + s + '×10<sup class="pexp">' + fmtExp(k) + '</sup>';
  }

  function radicalHTML(rad) {
    return `<span class="sqrt"><span class="radical">√</span><span class="radicand">${rad.toString()}</span></span>`;
  }

  function mixedHTML(coef) {
    const neg = coef.n < 0n;
    const an = neg ? -coef.n : coef.n;
    const d = coef.d;
    if (d === 1n) return (neg ? '−' : '') + an.toString();
    const whole = an / d, rem = an % d;
    const frac = `<span class="frac frac-res"><span class="num">${rem.toString()}</span><span class="den">${d.toString()}</span></span>`;
    if (whole === 0n) return (neg ? '−' : '') + frac;
    return (neg ? '−' : '') + whole.toString() + '&thinsp;' + frac;
  }

  // Returns HTML string or null if the exact form is too large to show
  function symToHTML(sym, opts) {
    opts = opts || {};
    if (sym.isZero()) return '0';
    const st = E.singleTerm(sym);
    if (st && opts.mixed && st.piExp === 0 && st.rad === 1n) return mixedHTML(st.coef);

    let L = 1n;
    for (const c of sym.terms.values()) L = lcmBig(L, c.d);
    const MAXV = 9999999999n;
    let tooBig = L > MAXV;
    const items = [];
    for (const [key, coef] of sym.terms) {
      const p = parseKey(key);
      const mult = L / coef.d;
      const ni = coef.n * mult;
      if (ni > MAXV || ni < -MAXV) tooBig = true;
      items.push({ piExp: p.piExp, rad: p.rad, ni });
    }
    if (tooBig || items.length > 16) return null;

    const kind = (it) => (it.rad === 1n && it.piExp === 0 ? 0 : it.rad === 1n ? 1 : 2);
    items.sort((a, b) => {
      const ka = kind(a), kb = kind(b);
      if (ka !== kb) return ka - kb;
      if (a.piExp !== b.piExp) return a.piExp - b.piExp;
      if (a.rad !== b.rad) return a.rad > b.rad ? -1 : 1;
      return 0;
    });

    let out = '';
    items.forEach((it, i) => {
      const neg = it.ni < 0n;
      const abs = neg ? -it.ni : it.ni;
      let symHtml = '';
      if (it.piExp > 0) {
        if (it.piExp === 1) symHtml += 'π';
        else symHtml += `<span class="pow"><span class="pbase">π</span><sup class="pexp">${it.piExp}</sup></span>`;
      }
      if (it.rad > 1n) symHtml += radicalHTML(it.rad);
      const coefStr = (abs === 1n && symHtml !== '') ? '' : abs.toString();
      const body = coefStr + symHtml;
      if (i === 0) out += (neg ? '<span class="op">−</span>' : '') + body;
      else out += ` <span class="op">${neg ? '−' : '+'}</span> ` + body;
    });
    if (L > 1n) {
      return `<span class="frac frac-res"><span class="num">${out}</span><span class="den">${L.toString()}</span></span>`;
    }
    return out;
  }

  function lcmBig(a, b) {
    const gcd = (x, y) => { while (y) { const t = x % y; x = y; y = t; } return x; };
    return (a / gcd(a, b)) * b;
  }

  function exactAvailable(val, opts) {
    if (!val || !val.exact) return false;
    return symToHTML(val.exact, opts) !== null;
  }

  // mode: 'exact' | 'decimal' | 'eng'
  function formatResultHTML(val, mode, opts) {
    opts = opts || {};
    if (mode === 'exact' && val.exact) {
      const h = symToHTML(val.exact, opts);
      if (h !== null) return h;
    }
    if (mode === 'eng') return engHTML(val.num());
    return decimalHTML(val.num());
  }

  const api = {
    N, FUNC_LABEL, getSlots, slotOrder, firstSlot, lastSlot, isValueNode, resolve, deepClone,
    insertNode, insertTemplate, wrapPrev, insertNumChar, insertOp,
    insertConst, insertAns, insertVar, insertRan, insertParen, insertAbs, insertFunc,
    insertFrac, insertPow, insertPowTemplate, insertTenPow, insertEPow, insertSci,
    insertSqrt, insertCbrt, insertNroot, insertLogbase, insertPost,
    backspace, closeParen, resetCursor,
    moveLeft, moveRight, moveUp, moveDown,
    renderEditor, renderSeq, renderNode, symToHTML, mixedHTML, radicalHTML,
    decimalHTML, engHTML, formatResultHTML, exactAvailable, fmtExp,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.FXDisplay = api;
})(typeof window !== 'undefined' ? window : globalThis);
