const path = require('path');
const E = require(path.join(__dirname, '..', 'js', 'engine.js'));
const D = require(path.join(__dirname, '..', 'js', 'natural.js'));

let pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('  ok  ', name); }
  else { fail++; console.log('  FAIL', name, extra !== undefined ? '=> ' + extra : ''); }
}
const expr = [], cur = { path: [], index: 0 };
const type = (s) => { for (const ch of String(s)) D.insertNumChar(expr, cur, ch); };
const val = (opts) => E.evaluate(expr, E.createContext(opts || {})).val;
const symStr = (v) => v.exact ? (v.exact.isZero() ? '0' : [...v.exact.terms.entries()].map(([k, x]) => k + '=' + x.toString()).sort().join(';')) : 'float:' + v.num();
const html = () => D.renderEditor(expr, cur);

// 1. 1/2 + 1/3
D.insertFrac(expr, cur, false);
D.insertNumChar(expr, cur, '2');
ok(D.moveRight(expr, cur) && cur.path.length === 1 && cur.path[0].slot === 'den', '→ moves from numerator to denominator', JSON.stringify(cur));
D.insertNumChar(expr, cur, '3');
ok(D.moveRight(expr, cur) && cur.path.length === 0 && cur.index === 1, '→ at end of denominator exits fraction', JSON.stringify(cur));
D.insertOp(expr, cur, '+');
D.insertFrac(expr, cur, false);
D.insertNumChar(expr, cur, '1'); D.moveRight(expr, cur); D.insertNumChar(expr, cur, '6');
ok(symStr(val()) === '0|1=5/6', 'typed 1/2 + 1/3 = 5/6', symStr(val()));
console.log('    html:', html());

// reset helper
function reset() { expr.length = 0; cur.path = []; cur.index = 0; }

// 2. power 2^3 + 1
reset();
type('2');
D.insertPow(expr, cur);
ok(cur.path.length === 1 && cur.path[0].slot === 'exp', 'pow key wraps 2 and enters exponent', JSON.stringify(cur));
type('3');
ok(symStr(val()) === '0|1=8', '2^3 = 8', symStr(val()));
ok(D.moveRight(expr, cur) && cur.path.length === 0 && cur.index === 1, '→ exits exponent', JSON.stringify(cur));
D.insertOp(expr, cur, '+'); type('1');
ok(symStr(val()) === '0|1=9', '2^3 + 1 = 9', symStr(val()));
console.log('    html:', html());

// 3. 123 x² wraps whole literal
reset(); type('123'); D.insertPost(expr, cur, 'sq');
ok(expr.length === 1 && expr[0].t === 'post' && expr[0].arg.length === 3, 'x² wraps whole 123 literal', JSON.stringify(expr));
ok(symStr(val()) === '0|1=15129', '123² = 15129', symStr(val()));

// 4. sqrt(3) * sqrt(3)
reset(); D.insertSqrt(expr, cur); type('3');
ok(cur.path.length === 1 && cur.path[0].slot === 'rad', 'cursor in radicand');
D.moveRight(expr, cur); D.insertOp(expr, cur, '*'); D.insertSqrt(expr, cur); type('3');
ok(symStr(val()) === '0|1=3', '√3 × √3 = 3', symStr(val()));
console.log('    html:', html());

// 5. backspace in fraction
reset(); D.insertFrac(expr, cur, false); type('1'); D.moveRight(expr, cur); type('2');
D.backspace(expr, cur);
ok(expr[0].den.length === 0 && cur.path.length === 1 && cur.index === 0, 'DEL removes denominator char');
D.backspace(expr, cur);
ok(expr.length === 0 && cur.path.length === 0, 'DEL on empty denominator removes fraction', JSON.stringify({ expr, cur }));
reset(); type('123'); D.backspace(expr, cur);
ok(symStr(val()) === '0|1=12', 'DEL removes last digit', symStr(val()));

// 6. function + closeParen
reset(); D.insertFunc(expr, cur, 'sin'); type('30');
ok(cur.path.length === 1 && cur.path[0].slot === 'arg', 'cursor inside sin()');
D.closeParen(expr, cur);
ok(cur.path.length === 0 && cur.index === 1, ') exits function', JSON.stringify(cur));
D.insertOp(expr, cur, '+'); type('1');
ok(symStr(val()) === '0|1=3/2', 'sin(30)+1 = 3/2', symStr(val()));
console.log('    html:', html());

// 7. mixed fraction 1 1/2
reset(); D.insertFrac(expr, cur, true);
ok(cur.path[0].slot === 'whole', 'mixed starts at whole');
type('1'); D.moveRight(expr, cur); ok(cur.path[0].slot === 'num', '→ whole->num'); type('1');
D.moveRight(expr, cur); ok(cur.path[0].slot === 'den', '→ num->den'); type('2');
ok(symStr(val()) === '0|1=3/2', '1 1/2 = 3/2', symStr(val()));
console.log('    html:', html());

// 7b. vertical cursor movement between fraction slots
reset(); D.insertFrac(expr, cur, false); type('5'); D.moveRight(expr, cur); type('3');
ok(cur.path.length === 1 && cur.path[0].slot === 'den' && cur.index === 1, '5/3 cursor sits in denominator');
ok(D.moveUp(expr, cur) && cur.path[0].slot === 'num' && cur.index === 1, '▲ jumps denominator -> numerator');
ok(D.moveDown(expr, cur) && cur.path[0].slot === 'den' && cur.index === 1, '▼ jumps numerator -> denominator');
reset(); D.insertFrac(expr, cur, true); type('1');
D.moveRight(expr, cur); type('2'); D.moveRight(expr, cur); type('3');
ok(D.moveUp(expr, cur) && cur.path[0].slot === 'num', '▲ mixed den -> num');
ok(D.moveUp(expr, cur) && cur.path[0].slot === 'whole', '▲ mixed num -> whole');
ok(D.moveDown(expr, cur) && cur.path[0].slot === 'num', '▼ mixed whole -> num');
reset(); type('2'); D.insertPow(expr, cur); type('3');
ok(cur.path[0].slot === 'exp' && D.moveUp(expr, cur) && cur.path[0].slot === 'base', '▲ power exponent -> base');
ok(D.moveDown(expr, cur) && cur.path[0].slot === 'exp', '▼ power base -> exponent');

// 8. pow with empty base
reset(); D.insertPow(expr, cur);
ok(cur.path.length === 1 && cur.path[0].slot === 'base', 'pow at empty enters base');
type('2'); D.moveRight(expr, cur); ok(cur.path[0].slot === 'exp', '→ base->exp'); type('3');
ok(symStr(val()) === '0|1=8', 'pow empty base 2^3 = 8', symStr(val()));

// 9. sci 12 x10^3
reset(); type('12'); D.insertSci(expr, cur); type('3');
ok(symStr(val()) === '0|1=12000', '12×10³ = 12000', symStr(val()));
console.log('    html:', html());

// 10. log base 2 of 8
reset(); D.insertLogbase(expr, cur);
ok(cur.path[0].slot === 'base', 'logbase starts in base');
type('2'); D.moveRight(expr, cur); ok(cur.path[0].slot === 'arg', '→ base->arg'); type('8');
ok(symStr(val()) === '0|1=3', 'log₂8 = 3', symStr(val()));
console.log('    html:', html());

// 11. cbrt and nroot
reset(); D.insertCbrt(expr, cur); type('8');
ok(symStr(val()) === '0|1=2', '∛8 = 2', symStr(val()));
reset(); D.insertNroot(expr, cur);
ok(cur.path[0].slot === 'n', 'nroot starts in index');
type('3'); D.moveRight(expr, cur); ok(cur.path[0].slot === 'rad', '→ index->radicand'); type('27');
ok(symStr(val()) === '0|1=3', '³√27 = 3', symStr(val()));
console.log('    html:', html());

// 12. operator replacement
reset(); type('2'); D.insertOp(expr, cur, '*'); D.insertOp(expr, cur, '+'); type('3');
ok(symStr(val()) === '0|1=5', '2 × → + 3 = 5', symStr(val()));

// 13. moving left from end enters template from right
reset(); D.insertFrac(expr, cur, false); type('1'); D.moveRight(expr, cur); type('2'); D.moveRight(expr, cur);
D.moveLeft(expr, cur);
ok(cur.path.length === 1 && cur.path[0].slot === 'den' && cur.index === 1, '← from after fraction enters denominator', JSON.stringify(cur));
D.moveLeft(expr, cur);
ok(cur.path.length === 1 && cur.path[0].slot === 'den' && cur.index === 0, '← in denominator moves to its start', JSON.stringify(cur));
D.moveLeft(expr, cur);
ok(cur.path.length === 1 && cur.path[0].slot === 'num' && cur.index === 1, '← at start of denominator moves to end of numerator', JSON.stringify(cur));
D.moveLeft(expr, cur);
ok(cur.path.length === 1 && cur.path[0].slot === 'num' && cur.index === 0, '← inside numerator', JSON.stringify(cur));
D.moveLeft(expr, cur);
ok(cur.path.length === 0 && cur.index === 0, '← at start of num exits before fraction', JSON.stringify(cur));

// 14. nested fractions typing (1/2)/(3/4)
reset(); D.insertFrac(expr, cur, false); D.insertFrac(expr, cur, false); type('1'); D.moveRight(expr, cur); type('2');
D.moveRight(expr, cur); // exit inner -> still in outer num at end
ok(cur.path.length === 1 && cur.path[0].slot === 'num' && cur.index === 1, 'exits inner fraction into outer numerator', JSON.stringify(cur));
D.moveRight(expr, cur); ok(cur.path[0].slot === 'den', '→ enters outer denominator'); D.insertFrac(expr, cur, false); type('3'); D.moveRight(expr, cur); type('4');
ok(symStr(val()) === '0|1=2/3', '(1/2)/(3/4) = 2/3', symStr(val()));

// 15. unary minus and percent
reset(); D.insertNumChar(expr, cur, '5'); D.insertOp(expr, cur, '-'); type('2');
ok(symStr(val()) === '0|1=3', '5 − 2 = 3');
reset(); type('50'); D.insertPost(expr, cur, 'pct');
ok(symStr(val()) === '0|1=1/2', '50% = 1/2');

// 15b. (−) key belongs to number: (−3)² = 9, but 5 − 3² = −4
reset(); D.insertOp(expr, cur, '-'); type('3'); D.insertPost(expr, cur, 'sq');
ok(symStr(val()) === '0|1=9', '(−3)² = 9', symStr(val()));
reset(); type('5'); D.insertOp(expr, cur, '-'); type('3'); D.insertPost(expr, cur, 'sq');
ok(symStr(val()) === '0|1=-4', '5 − 3² = −4', symStr(val()));

// 16. editor rendering smoke test for every node type
reset(); D.insertFrac(expr, cur, false); type('1'); D.moveRight(expr, cur); type('2'); D.moveRight(expr, cur);
D.insertOp(expr, cur, '+'); D.insertSqrt(expr, cur); type('3'); D.moveRight(expr, cur);
D.insertOp(expr, cur, '+'); type('2'); D.insertPow(expr, cur); type('2'); D.moveRight(expr, cur);
const h = html();
ok(/class="frac"/.test(h) && /class="sqrt"/.test(h) && /class="pow"/.test(h) && /caret/.test(h), 'render has frac, sqrt, pow, caret', h);

console.log('\nPASS', pass, 'FAIL', fail);
process.exit(fail ? 1 : 0);
