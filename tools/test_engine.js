const path = require('path');
const E = require(path.join(__dirname, '..', 'js', 'engine.js'));
const D = require(path.join(__dirname, '..', 'js', 'natural.js'));
const N = D.N;

let pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ok  ', name); }
  else { fail++; console.log('  FAIL', name, extra !== undefined ? '=> ' + extra : ''); }
}
const dig = (s) => String(s).split('').map(ch => N.num(ch));
const arr = (x) => (Array.isArray(x) ? x : [x]).flat(Infinity);
const frac = (n, d) => { const f = N.frac(); f.num = arr(n); f.den = arr(d); return f; };
const F = (a, b) => frac(dig(a), dig(b));
const par = (nodes) => [N.wrap('paren', '', arr(nodes))];
const fn = (name, nodes) => N.wrap('func', name, arr(nodes));
const neg = (nodes) => [N.op('neg'), ...arr(nodes)];
function ev(expr, opts) { expr = arr(expr).flat(Infinity); return E.evaluate(expr, E.createContext(opts || {})); }
function evErr(expr, opts) {
  try { ev(expr, opts); return null; } catch (e) { return e.message; }
}
function symStr(sym) {
  if (sym.isZero()) return '0';
  return [...sym.terms.entries()].map(([k, v]) => k + '=' + v.toString()).sort().join(';');
}
function eq(expr, expectedStr, opts, name) {
  try {
    const { val } = ev(expr, opts);
    const got = val.exact ? symStr(val.exact) : 'float:' + val.num();
    ok(got === expectedStr, name, got);
  } catch (e) { ok(false, name, 'threw ' + e.message); }
}
function approx(expr, expected, opts, name, tol = 1e-9) {
  try {
    const { val } = ev(expr, opts);
    const got = val.num();
    ok(Math.abs(got - expected) <= tol * Math.max(1, Math.abs(expected)), name, got);
  } catch (e) { ok(false, name, 'threw ' + e.message); }
}
function errIs(expr, msg, opts, name) {
  const got = evErr(expr, opts);
  ok(got === msg, name, got);
}

console.log('--- fractions');
eq([F('1', '2'), N.op('+'), F('1', '3')], '0|1=5/6', {}, '1/2 + 1/3 = 5/6');
eq([frac([F('1', '2')], [F('3', '4')])], '0|1=2/3', {}, '(1/2)/(3/4) = 2/3');
eq([F('2', '3'), N.op('*'), par([F('1', '4'), N.op('+'), F('1', '5')])], '0|1=3/10', {}, '2/3*(1/4+1/5)=3/10');
{
  const m = N.mixed(); m.whole = neg(dig('1')); m.num = dig('1'); m.den = dig('2');
  eq([m], '0|1=-3/2', {}, 'mixed -1 1/2 = -3/2');
}
{
  const m = N.mixed(); m.whole = dig('2'); m.num = dig('1'); m.den = dig('4');
  eq([m], '0|1=9/4', {}, 'mixed 2 1/4 = 9/4');
}
eq([N.post('pct', dig('50'))], '0|1=1/2', {}, '50% = 1/2');
eq([dig('5'), N.op('P'), dig('2')], '0|1=20', {}, '5 P 2 = 20');
eq([dig('5'), N.op('C'), dig('2')], '0|1=10', {}, '5 C 2 = 10');
eq([dig('10'), N.op('C'), dig('3')], '0|1=120', {}, '10 C 3 = 120');

console.log('--- decimals / implicit multiplication');
{
  const r = ev([...dig('0.1'), N.op('+'), ...dig('0.2')]);
  ok(r.hasDecimal === true, '0.1+0.2 hasDecimal');
  ok(symStr(r.val.exact) === '0|1=3/10', '0.1+0.2 exact = 3/10', symStr(r.val.exact));
  ok(D.decimalHTML(r.val.num()) === '0.3', '0.1+0.2 decimal HTML = 0.3', D.decimalHTML(r.val.num()));
}
approx([dig('1'), N.op('/'), dig('2'), N.cnst('π')], 1 / (2 * Math.PI), {}, '1 ÷ 2π = 1/(2π) implicit mult priority');
eq([dig('6'), N.op('/'), dig('2'), par([dig('1'), N.op('+'), dig('2')])], '0|1=1', {}, '6 ÷ 2(1+2) = 1');
eq([dig('2'), N.cnst('π')], '1|1=2', {}, '2π = 2π');
eq([dig('2'), par([dig('1'), N.op('+'), dig('2')])], '0|1=6', {}, '2(1+2) = 6');

console.log('--- radicals and pi');
const screenExpr = [frac([...dig('3'), N.sqrt(dig('3'))], dig('2')), N.op('+'), frac([N.sqrt(dig('2'))], dig('3'))];
eq(screenExpr, '0|2=1/3;0|3=3/2', {}, '3√3/2 + √2/3 canonical terms');
{
  const { val } = ev(screenExpr);
  const html = D.symToHTML(val.exact);
  console.log('    HTML:', html);
  const flat = html.replace(/<[^>]+>/g, '');
  ok(/frac-res/.test(html) && flat === '9√3 + 2√26', 'screen example rendered as (9√3 + 2√2)/6', flat);
  ok(/class="den">6</.test(html), 'denominator 6', html);
}
eq([N.sqrt(dig('12'))], '0|3=2', {}, '√12 = 2√3');
eq([N.sqrt([F('3', '4')])], '0|3=1/2', {}, '√(3/4) = √3/2');
eq([N.sqrt([N.sqrt(dig('4'))])], '0|2=1', {}, '√(√4) = √2');
eq([frac(dig('1'), [N.sqrt(dig('2'))])], '0|2=1/2', {}, '1/√2 = √2/2');
eq([frac(dig('1'), [N.sqrt(dig('3')), N.op('-'), dig('1')])], '0|1=1/2;0|3=1/2', {}, '1/(√3−1) = (√3+1)/2');
eq([frac(dig('1'), [dig('1'), N.op('+'), N.sqrt(dig('2')), N.op('+'), N.sqrt(dig('3'))])], '0|1=1/2;0|2=1/4;0|6=-1/4', {}, '1/(1+√2+√3) = (2−√6+√2)/4');
approx([dig('1'), N.op('/'), N.cnst('π')], 1 / Math.PI, {}, '1/π falls back to float');
errIs([N.sqrt(neg(dig('1')))], 'Math ERROR', {}, '√(−1) = Math ERROR');

console.log('--- powers / roots');
eq([N.pow(dig('2'), dig('10'))], '0|1=1024', {}, '2^10 = 1024');
eq([N.pow(dig('2'), neg(dig('2')))], '0|1=1/4', {}, '2^-2 = 1/4');
eq([N.pow(dig('9'), [F('1', '2')])], '0|1=3', {}, '9^(1/2) = 3');
eq([N.pow(dig('2'), [F('1', '2')])], '0|2=1', {}, '2^(1/2) = √2');
eq([N.pow(dig('12'), [F('1', '2')])], '0|3=2', {}, '12^(1/2) = 2√3');
eq([N.pow(dig('16'), [F('3', '4')])], '0|1=8', {}, '16^(3/4) = 8');
eq([N.pow(par(neg(dig('8'))), [F('1', '3')])], '0|1=-2', {}, '(−8)^(1/3) = −2');
errIs([N.pow(par(neg(dig('4'))), [F('1', '2')])], 'Math ERROR', {}, '(−4)^(1/2) = Math ERROR');
errIs([N.pow(dig('0'), dig('0'))], 'Math ERROR', {}, '0^0 = Math ERROR');
errIs([N.pow(dig('0'), neg(dig('1')))], 'Math ERROR', {}, '0^-1 = Math ERROR');
(function () {
  const nr = N.nroot(); nr.n = dig('3'); nr.rad = dig('27');
  eq([nr], '0|1=3', {}, '3rd root of 27 = 3');
})();
(function () {
  const nr = N.nroot(); nr.n = dig('3'); nr.rad = dig('2');
  approx([nr], Math.cbrt(2), {}, '3rd root of 2 ≈ 1.2599');
})();
eq([N.cbrt(par(neg(dig('8'))))], '0|1=-2', {}, '∛(−8) = −2');
eq([N.post('sq', par([dig('1'), N.op('+'), N.sqrt(dig('2'))]))], '0|1=3;0|2=2', {}, '(1+√2)² = 3+2√2');

console.log('--- logs / factorial');
eq([fn('log', dig('1000'))], '0|1=3', {}, 'log(1000) = 3');
eq([fn('log', dig('0.01'))], '0|1=-2', {}, 'log(0.01) = −2');
eq([fn('ln', dig('1'))], '0', {}, 'ln(1) = 0');
(function () {
  const lb = N.logbase(); lb.base = dig('2'); lb.arg = dig('8');
  eq([lb], '0|1=3', {}, 'log₂8 = 3');
})();
approx([fn('log', dig('2'))], Math.log10(2), {}, 'log(2) ≈ 0.3010299957');
eq([fn('log', dig('1'))], '0', {}, 'log(1) = 0');
errIs([fn('log', dig('0'))], 'Math ERROR', {}, 'log(0) = Math ERROR');
eq([N.post('fact', dig('5'))], '0|1=120', {}, '5! = 120');
errIs([N.post('fact', dig('70'))], 'Math ERROR', {}, '70! = Math ERROR');
errIs([N.post('fact', neg(dig('1')))], 'Math ERROR', {}, '(−1)! = Math ERROR');
eq([N.post('inv', [F('2', '3')])], '0|1=3/2', {}, '(2/3)^-1 = 3/2');

console.log('--- trig');
eq([fn('sin', dig('30'))], '0|1=1/2', {}, 'sin 30° = 1/2');
eq([fn('cos', dig('60'))], '0|1=1/2', {}, 'cos 60° = 1/2');
eq([fn('sin', dig('45'))], '0|2=1/2', {}, 'sin 45° = √2/2');
eq([fn('sin', dig('15'))], '0|2=-1/4;0|6=1/4', {}, 'sin 15° = (√6−√2)/4');
eq([fn('tan', dig('45'))], '0|1=1', {}, 'tan 45° = 1');
eq([fn('sin', dig('180'))], '0', {}, 'sin 180° = 0');
eq([fn('sin', neg(dig('30')))], '0|1=-1/2', {}, 'sin(−30°) = −1/2');
errIs([fn('tan', dig('90'))], 'Math ERROR', {}, 'tan 90° = Math ERROR');
{
  const r = ev([fn('sin', dig('1'))]);
  ok(Math.abs(r.val.num() - Math.sin(Math.PI / 180)) < 1e-12, 'sin 1° ≈ 0.01745240644', r.val.num());
}
{
  const r = ev([fn('sin', [N.cnst('π')])], { angle: 'R' });
  ok(r.val.exact && r.val.exact.isZero(), 'sin π (RAD) = 0', r.val.num());
  const r2 = ev([fn('cos', [frac([N.cnst('π')], dig('3'))])], { angle: 'R' });
  ok(symStr(r2.val.exact) === '0|1=1/2', 'cos(π/3) (RAD) = 1/2', symStr(r2.val.exact));
  const r3 = ev([fn('sin', [frac([N.cnst('π')], dig('6'))])], { angle: 'R' });
  ok(symStr(r3.val.exact) === '0|1=1/2', 'sin(π/6) (RAD) = 1/2', symStr(r3.val.exact));
  const r4 = ev([fn('sin', dig('100'))], { angle: 'G' });
  ok(r4.val.exact && symStr(r4.val.exact) === '0|1=1', 'sin 100 grad = 1', symStr(r4.val.exact));
}
eq([fn('asin', F('1', '2'))], '0|1=30', {}, 'asin(1/2) DEG = 30');
eq([fn('asin', F('1', '2'))], '1|1=1/6', { angle: 'R' }, 'asin(1/2) RAD = π/6');
eq([fn('acos', par(neg(F('1', '2'))))], '0|1=120', {}, 'acos(−1/2) DEG = 120');
eq([fn('atan', [N.sqrt(dig('3'))])], '0|1=60', {}, 'atan(√3) DEG = 60');
eq([fn('atan', dig('1'))], '0|1=45', {}, 'atan(1) DEG = 45');
eq([fn('atan', dig('1'))], '1|1=1/4', { angle: 'R' }, 'atan(1) RAD = π/4');
eq([N.post('sq', [fn('sin', dig('30'))]), N.op('+'), N.post('sq', [fn('cos', dig('30'))])], '0|1=1', {}, 'sin²30° + cos²30° = 1');
{
  const r = ev([fn('cosh', dig('0'))]);
  ok(r.val.exact && symStr(r.val.exact) === '0|1=1', 'cosh 0 = 1');
  const r2 = ev([fn('sinh', dig('1'))]);
  ok(Math.abs(r2.val.num() - Math.sinh(1)) < 1e-12, 'sinh 1 ≈ 1.1752', r2.val.num());
}
errIs([fn('asin', dig('2'))], 'Math ERROR', {}, 'asin(2) = Math ERROR');

console.log('--- decimal formatting');
function dhtml(x) { return D.decimalHTML(x); }
ok(dhtml(1 / 3) === '0.3333333333', '1/3 decimal', dhtml(1 / 3));
ok(dhtml(2 / 3) === '0.6666666667', '2/3 decimal', dhtml(2 / 3));
ok(dhtml(0.125) === '0.125', '0.125 decimal', dhtml(0.125));
ok(dhtml(1e10) === '1×10<sup class="pexp">10</sup>', '1e10 sci', dhtml(1e10));
ok(dhtml(1e-10) === '1×10<sup class="pexp">−10</sup>', '1e-10 sci', dhtml(1e-10));
ok(dhtml(1e-9) === '0.000000001', '1e-9 plain', dhtml(1e-9));
ok(dhtml(9999999999) === '9999999999', '9999999999 plain', dhtml(9999999999));
ok(dhtml(-123.45) === '−123.45', '-123.45', dhtml(-123.45));
ok(dhtml(0) === '0', '0', dhtml(0));
ok(dhtml(1.4142135623730951) === '1.414213562', '√2 decimal 10 digits', dhtml(1.4142135623730951));
ok(D.engHTML(12345) === '12.345×10<sup class="pexp">3</sup>', 'eng 12345', D.engHTML(12345));
ok(D.engHTML(0.00123) === '1.23×10<sup class="pexp">−3</sup>', 'eng 0.00123', D.engHTML(0.00123));

console.log('--- result HTML / edge cases');
{
  const { val } = ev([F('1', '2'), N.op('+'), F('1', '3')]);
  const h = D.formatResultHTML(val, 'exact', {});
  console.log('    1/2+1/3 HTML:', h);
  ok(/frac-res/.test(h) && />5</.test(h) && />6</.test(h), 'exact 5/6 is fraction', h);
  const { val: v0 } = ev([F('5', '6')]);
  const hm = D.formatResultHTML(v0, 'exact', { mixed: true });
  ok(hm === h, 'mixed option no change for 5/6');
  const { val: v2 } = ev([F('5', '3')]);
  const hm2 = D.formatResultHTML(v2, 'exact', { mixed: true });
  console.log('    5/3 mixed HTML:', hm2);
  ok(/^1&thinsp;/.test(hm2) && /frac-res/.test(hm2) && />2</.test(hm2) && />3</.test(hm2), '5/3 mixed = 1 2/3', hm2);
}
errIs([dig('1'), N.op('/'), dig('0')], 'Math ERROR', {}, '1/0 = Math ERROR');
errIs([dig('1'), N.op('+')], 'Syntax ERROR', {}, '1+ = Syntax ERROR');
errIs([par([])], 'Syntax ERROR', {}, '() = Syntax ERROR');
errIs([...dig('1..2')], 'Syntax ERROR', {}, '1..2 = Syntax ERROR');
console.log('    empty root:', symStr(ev([]).val.exact));

console.log('--- trig table sanity');
let trigBad = 0;
for (const deg of [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 225, 240, 270, 300, 315, 330, 345]) {
  const s = ev([fn('sin', dig(String(deg)))]).val.num();
  const c = ev([fn('cos', dig(String(deg)))]).val.num();
  const es = Math.sin(deg * Math.PI / 180), ec = Math.cos(deg * Math.PI / 180);
  if (Math.abs(s - es) > 1e-9 || Math.abs(c - ec) > 1e-9) { trigBad++; console.log('   bad', deg, s, es, c, ec); }
  if (deg !== 90 && deg !== 270) {
    const t = ev([fn('tan', dig(String(deg)))]).val.num();
    const et = Math.tan(deg * Math.PI / 180);
    if (Math.abs(t - et) > 1e-8) { trigBad++; console.log('   bad tan', deg, t, et); }
  }
}
ok(trigBad === 0, 'trig table 0..345 by 15° matches Math', trigBad);

console.log('\nPASS', pass, 'FAIL', fail);
process.exit(fail ? 1 : 0);
