/* fx-82ES PLUS web edition — key hotspots (coordinates in 293×582 image space)
 * title: { en, ru } — localized tooltip / aria-label
 * group: fn | num | orange | purple | nav — keycap colour in the minimal skin
 * cap:   short label drawn on the keycap in the minimal skin
 * hint:  tiny secondary print under the label (SHIFT / ALPHA hints)
 */
(function (global) {
  'use strict';
  const W = 293, H = 582;
  const KEYS = [];
  const tt = (en, ru) => ({ en, ru });
  function add(id, label, title, x, y, w, h, r, group, cap, hint) {
    KEYS.push({
      id, label, title, x, y, w, h,
      r: r || '30%',
      group: group || 'fn',
      cap: cap || label,
      hint: hint || '',
    });
  }
  function topKey(col, row, id, label, title, group, cap) {
    const cols = [50, 88.7, 127.7, 165.7, 204, 242.2];
    const ys = [257.5, 290.5, 323, 355];
    add(id, label, title, cols[col] - 17.5, ys[row], 35, 22.5, '34%', group, cap);
  }
  function numKey(col, row, id, label, title, w, h, group, cap) {
    const cols = [54, 99.2, 145.4, 192.4, 238.3];
    const ys = [391, 432.5, 475, 512.5];
    w = w || 39.5; h = h || 29;
    add(id, label, title, cols[col] - w / 2, ys[row], w, h, '32%', group, cap);
  }

  // ---- top purple cluster ----
  add('shift', 'SHIFT', tt('SHIFT — second function (yellow labels)', 'SHIFT — вторая функция (жёлтые надписи)'), 32, 209, 36, 28, '50%', 'purple', 'SHIFT', '2nd');
  add('alpha', 'ALPHA', tt('ALPHA — letter variables (red labels)', 'ALPHA — буквенные переменные (красные надписи)'), 70, 212, 36, 29, '50%', 'purple', 'ALPHA', 'α');
  add('mode', 'MODE', tt('MODE — mode / SETUP (angle, fractions, skin, language)', 'MODE — режим / SETUP (углы, дроби, оформление, язык)'), 188, 214, 36, 28, '50%', 'fn', 'MODE');
  add('on', 'ON', tt('ON — power on', 'ON — включить'), 226, 210, 36, 27, '50%', 'orange', 'ON');
  // REPLAY pad
  add('pad-up', '▲', tt('History up (or move up inside a template)', 'История вверх (или вверх по шаблону)'), 129, 209, 35, 27, '50%', 'nav', '▲');
  add('pad-down', '▼', tt('History down (or move down inside a template)', 'История вниз (или вниз по шаблону)'), 129, 249, 35, 27, '50%', 'nav', '▼');
  add('pad-left', '◀', tt('Move cursor left', 'Курсор влево'), 112, 224, 24, 34, '50%', 'nav', '◀');
  add('pad-right', '▶', tt('Move cursor right', 'Курсор вправо'), 156, 224, 24, 34, '50%', 'nav', '▶');

  // ---- row A ----
  topKey(0, 0, 'abs', 'Abs', tt('Abs — absolute value |x|', 'Abs — модуль |x|'), 'fn', 'Abs');
  topKey(1, 0, 'cube', 'x³', tt('x³ — cube (postfix)', 'x³ — куб (постфикс)'), 'fn', 'x³');
  topKey(4, 0, 'inv', 'x⁻¹', tt('x⁻¹ — reciprocal; SHIFT: x! (factorial)', 'x⁻¹ — обратное число; SHIFT: x! (факториал)'), 'fn', 'x⁻¹');
  topKey(5, 0, 'logbox', 'log□', tt('log□ — logarithm with a custom base', 'log□ — логарифм с произвольным основанием'), 'fn', 'logₐ');
  // ---- row B ----
  topKey(0, 1, 'frac', '▭/▭', tt('Fraction (numerator/denominator); SHIFT: mixed number', 'Дробь (числитель/знаменатель); SHIFT: смешанная дробь'), 'fn', 'a/b');
  topKey(1, 1, 'sqrt', '√', tt('Square root; SHIFT: ∛ (cube root)', 'Квадратный корень; SHIFT: ∛ (кубический корень)'), 'fn', '√');
  topKey(2, 1, 'sq', 'x²', tt('x² — square (postfix)', 'x² — квадрат (постфикс)'), 'fn', 'x²');
  topKey(3, 1, 'pow', 'x^■', tt('Power x^y; SHIFT: nth root', 'Степень x^y; SHIFT: корень n-й степени'), 'fn', 'xʸ');
  topKey(4, 1, 'log', 'log', tt('Common logarithm; SHIFT: 10^x', 'Десятичный логарифм; SHIFT: 10^x'), 'fn', 'log');
  topKey(5, 1, 'ln', 'ln', tt('Natural logarithm; SHIFT: e^x', 'Натуральный логарифм; SHIFT: e^x'), 'fn', 'ln');
  // ---- row C ----
  topKey(0, 2, 'neg', '(−)', tt('(−) — negation; ALPHA: variable A', '(−) — отрицание; ALPHA: переменная A'), 'fn', '(−)');
  topKey(1, 2, 'dms', '°′″', tt('°′″ — degrees/minutes/seconds; SHIFT: FACT (prime factorisation); ALPHA: B', '°′″ — градусы/минуты/секунды; SHIFT: FACT (разложение на множители); ALPHA: B'), 'fn', '°′″');
  topKey(2, 2, 'hyp', 'hyp', tt('hyp — hyperbolic functions; ALPHA: C', 'hyp — гиперболические функции; ALPHA: C'), 'fn', 'hyp');
  topKey(3, 2, 'sin', 'sin', tt('sin; SHIFT: sin⁻¹; ALPHA: D', 'sin; SHIFT: sin⁻¹; ALPHA: D'), 'fn', 'sin');
  topKey(4, 2, 'cos', 'cos', tt('cos; SHIFT: cos⁻¹; ALPHA: E', 'cos; SHIFT: cos⁻¹; ALPHA: E'), 'fn', 'cos');
  topKey(5, 2, 'tan', 'tan', tt('tan; SHIFT: tan⁻¹; ALPHA: F', 'tan; SHIFT: tan⁻¹; ALPHA: F'), 'fn', 'tan');
  // ---- row D ----
  topKey(0, 3, 'rcl', 'RCL', tt('RCL — recall a variable; SHIFT: STO (store)', 'RCL — вызвать переменную; SHIFT: STO (сохранить)'), 'fn', 'RCL');
  topKey(1, 3, 'eng', 'ENG', tt('ENG — engineering format ×10³; SHIFT: standard display', 'ENG — инженерный формат ×10³; SHIFT: обычный вид'), 'fn', 'ENG');
  topKey(2, 3, 'lparen', '(', tt('( — parenthesis; SHIFT: % (percent)', '( — скобка; SHIFT: % (процент)'), 'fn', '(');
  topKey(3, 3, 'rparen', ')', tt(') — close parenthesis/function; ALPHA: X', ') — закрыть скобку/функцию; ALPHA: X'), 'fn', ')');
  topKey(4, 3, 'sd', 'S⇔D', tt('S⇔D — fraction ⇔ decimal; SHIFT: mixed ⇔ improper; ALPHA: Y', 'S⇔D — дробь ⇔ десятичная; SHIFT: смешанная ⇔ неправильная; ALPHA: Y'), 'fn', 'S⇔D');
  topKey(5, 3, 'mplus', 'M+', tt('M+ — add to memory; SHIFT: M−; ALPHA: M', 'M+ — прибавить к памяти; SHIFT: M−; ALPHA: M'), 'fn', 'M+');

  // ---- numeric block ----
  numKey(0, 0, 'd7', '7', tt('7', '7'), 0, 0, 'num');
  numKey(1, 0, 'd8', '8', tt('8', '8'), 0, 0, 'num');
  numKey(2, 0, 'd9', '9', tt('9; SHIFT: CLR (clear memory and history)', '9; SHIFT: CLR (очистить память и историю)'), 0, 0, 'num');
  numKey(3, 0, 'del', 'DEL', tt('DEL — delete the character to the left; SHIFT: INS', 'DEL — удалить символ слева; SHIFT: INS'), 40, 30, 'num');
  numKey(4, 0, 'ac', 'AC', tt('AC — clear all; SHIFT: OFF (power off)', 'AC — очистить всё; SHIFT: OFF (выключить)'), 41, 30, 'orange');

  numKey(0, 1, 'd4', '4', tt('4', '4'), 0, 0, 'num');
  numKey(1, 1, 'd5', '5', tt('5', '5'), 0, 0, 'num');
  numKey(2, 1, 'd6', '6', tt('6', '6'), 0, 0, 'num');
  numKey(3, 1, 'mul', '×', tt('×; SHIFT: nPr (permutations)', '×; SHIFT: nPr (перестановки)'), 0, 0, 'num');
  numKey(4, 1, 'div', '÷', tt('÷; SHIFT: nCr (combinations)', '÷; SHIFT: nCr (сочетания)'), 0, 0, 'num');

  numKey(0, 2, 'd1', '1', tt('1; SHIFT: STAT (statistics mode — not implemented)', '1; SHIFT: STAT (режим статистики — не реализован)'), 0, 0, 'num');
  numKey(1, 2, 'd2', '2', tt('2', '2'), 0, 0, 'num');
  numKey(2, 2, 'd3', '3', tt('3', '3'), 0, 0, 'num');
  numKey(3, 2, 'add', '+', tt('+; SHIFT: Pol (not implemented)', '+; SHIFT: Pol (не реализовано)'), 0, 0, 'num');
  numKey(4, 2, 'sub', '−', tt('−; SHIFT: Rec (not implemented)', '−; SHIFT: Rec (не реализовано)'), 0, 0, 'num');

  numKey(0, 3, 'd0', '0', tt('0; SHIFT: Rnd (round to 10 digits)', '0; SHIFT: Rnd (округлить до 10 знаков)'), 0, 0, 'num');
  numKey(1, 3, 'dot', '.', tt('. (decimal point); SHIFT: Ran# (random number)', '. (десятичная точка); SHIFT: Ran# (случайное число)'), 0, 0, 'num');
  numKey(2, 3, 'sci', '×10ˣ', tt('×10ˣ — power of ten; SHIFT: π; ALPHA: e', '×10ˣ — степень десяти; SHIFT: π; ALPHA: e'), 42, 29, 'num');
  numKey(3, 3, 'ans', 'Ans', tt('Ans — previous result; SHIFT: DRG▶ (not implemented)', 'Ans — предыдущий результат; SHIFT: DRG▶ (не реализовано)'), 41, 29, 'num');
  numKey(4, 3, 'eq', '=', tt('= — evaluate', '= — вычислить'), 41, 30, 'orange');

  const KEY_BY_ID = {};
  for (const k of KEYS) KEY_BY_ID[k.id] = k;

  const api = { W, H, KEYS, KEY_BY_ID };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.FXKeypad = api;
})(typeof window !== 'undefined' ? window : globalThis);
