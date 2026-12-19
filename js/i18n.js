/* fx-82ES PLUS web edition — tiny i18n layer (EN default, RU optional)
 * Static text: data-i18n / data-i18n-html / data-i18n-title /
 *              data-i18n-aria-label / data-i18n-content
 * Dynamic text: FXI18n.t(key, vars)
 * Language persistence: localStorage["fx82.lang"] = "en" | "ru"
 */
(function (global) {
  'use strict';
  const DEFAULT_LANG = 'en';
  const STORAGE_KEY = 'fx82.lang';
  const LANGS = ['en', 'ru'];

  const DICT = {
    en: {
      'app.title': 'fx-82ES PLUS — Natural Display (web)',
      'app.description': 'A Casio fx-82ES PLUS in the browser: Natural Display input and an exact math engine for fractions, radicals, pi, powers and trigonometry. Runs fully offline.',

      'aria.calculator': 'Calculator',
      'aria.calcPhoto': 'Casio fx-82ES PLUS calculator, photo skin',
      'aria.calcMinimal': 'Casio fx-82ES PLUS calculator, minimal skin',
      'aria.tools': 'Calculator tools',
      'aria.close': 'Close',

      'tools.history': 'History',
      'tools.help': 'Guide',
      'tools.setup': 'Setup',

      'brand.tagline': 'web edition',
      'brand.lead': 'A realistic de-branded shell, live keys — and an exact math engine underneath: fractions, radicals, π, powers and trigonometry.',

      'underCalc': 'Click the keys or type on your keyboard. <kbd>Enter</kbd> = &quot;=&quot;, <kbd>Backspace</kbd> = DEL, <kbd>Esc</kbd> = AC, <kbd>↑</kbd>/<kbd>↓</kbd> = move between template slots.',

      'examples.title': 'Try it',
      'examples.screen': '3√3/2 + √2/3 — the screen example',

      'help.title': 'Field guide',

      'history.title': 'History',
      'history.note': 'Click an entry to load it back into the display.',
      'history.empty': 'No calculations yet.',
      'history.clear': 'Clear history',
      'history.done': 'Done',

      'features.title': 'What the engine can do',
      'features.fractions': '<b>Stacked fractions</b> — proper and mixed, any nesting, exact BigInt arithmetic.',
      'features.radicals': '<b>Radicals and π</b> — <span class="eq">3√3/2 + √2/3 → (9√3 + 2√2)/6</span>, <span class="eq">1/(√3−1) → (1+√3)/2</span>.',
      'features.powers': '<b>Powers, roots, logs</b> — x², x³, xʸ, ⁿ√, ∛, log, ln, logₐb, 10ˣ, eˣ.',
      'features.trig': '<b>Trigonometry</b> — DEG/RAD/GRAD, exact values (sin 30° = 1/2, cos 30° = √3/2), inverse and hyperbolic.',
      'features.native': '<b>Calculator-native</b> — S⇔D, Ans, memory M+/M−, variables A–F, X, Y, factorial, %, nPr/nCr, history.',

      'tips.title': 'Tips',
      'tips.frac.dt': 'Fraction',
      'tips.frac.dd': 'key <b>a/b</b>: type the numerator, then <kbd>↓</kbd> or <kbd>→</kbd> for the denominator. <kbd>Shift</kbd> + <b>a/b</b> gives a mixed number.',
      'tips.replay.dt': 'Replay pad',
      'tips.replay.dd': '<kbd>▲</kbd> and <kbd>▼</kbd> move between the slots of a fraction, power or root — from denominator straight to numerator. History has its own button.',
      'tips.pow.dt': 'Power',
      'tips.pow.dd': 'type the base and press <b>xʸ</b> — the cursor jumps to the exponent. <kbd>→</kbd> at the end of the exponent leaves the template.',
      'tips.root.dt': 'Root',
      'tips.root.dd': '<b>√</b> inserts a square root; <kbd>Shift</kbd>+<b>√</b> gives ∛; <kbd>Shift</kbd>+<b>xʸ</b> gives an nth root.',
      'tips.sd.dt': 'S⇔D',
      'tips.sd.dd': 'toggles exact form (fraction, √, π) and decimal. <kbd>Shift</kbd>+<b>S⇔D</b> switches mixed/improper fractions.',
      'tips.kb.dt': 'Keyboard',
      'tips.kb.dd': '<kbd>0-9</kbd>, <kbd>+ - * /</kbd>, <kbd>( )</kbd>, <kbd>^</kbd>, <kbd>r</kbd> √, <kbd>f</kbd> fraction, <kbd>p</kbd> π, <kbd>s c t</kbd> sin/cos/tan, <kbd>!</kbd>, <kbd>%</kbd>.',

      'settings.note': 'Main mode <b>COMP</b> (calculate) is active. Angle, fraction display, skin and language are set here.',
      'settings.skin.legend': 'Skin',
      'settings.skin.photo': 'Photo — realistic Casio shell',
      'settings.skin.minimal': 'Minimal — clean CSS case',
      'settings.lang.legend': 'Language',
      'settings.lang.en': 'English',
      'settings.lang.ru': 'Русский',
      'settings.angle.legend': 'Angle unit',
      'settings.angle.deg': 'Degrees (DEG) — default',
      'settings.angle.rad': 'Radians (RAD)',
      'settings.angle.grad': 'Gradians (GRAD)',
      'settings.frac.legend': 'Exact fractions in results',
      'settings.frac.improper': 'Improper (5/3)',
      'settings.frac.mixed': 'Mixed (1 2/3)',
      'settings.install': 'Install app',
      'settings.done': 'Done',

      'toast.memAdd': 'M+ → added to memory M',
      'toast.memSub': 'M− → subtracted from memory M',
      'toast.exactUnavailable': 'Exact form is not available',
      'toast.mixedOn': 'Fractions: mixed (1 2/3)',
      'toast.mixedOff': 'Fractions: improper (5/3)',
      'toast.clr': 'CLR: memory, variables and history cleared',
      'toast.historyCleared': 'History cleared',
      'toast.fact': 'FACT:',
      'toast.factNone': 'FACT: no value to factor',
      'toast.factInt': 'FACT works only for integers ≥ 2',
      'toast.factBig': 'FACT: number is too large',
      'toast.saved': 'Saved → {name}',
      'toast.ranint': 'RanInt — not implemented',
      'toast.alphaNone': 'ALPHA: no function for this key',
      'toast.ins': 'INS — insert mode (default)',
      'toast.comma': 'Comma (,) — not implemented',
      'toast.pressEq': 'Press = first',
      'toast.dms': '°′″ — degrees/minutes/seconds input is not implemented',
      'toast.drg': 'DRG▶ — angle conversion is not implemented',
      'toast.stat': 'STAT — statistics mode is not implemented (COMP only)',
      'toast.pol': 'Pol — not implemented',
      'toast.rec': 'Rec — not implemented',
    },
    ru: {
      'app.title': 'fx-82ES PLUS — Natural Display (веб)',
      'app.description': 'Casio fx-82ES PLUS в браузере: ввод Natural Display и точный движок для дробей, радикалов, π, степеней и тригонометрии. Работает полностью офлайн.',

      'aria.calculator': 'Калькулятор',
      'aria.calcPhoto': 'Калькулятор Casio fx-82ES PLUS, фото-оформление',
      'aria.calcMinimal': 'Калькулятор Casio fx-82ES PLUS, минималистичное оформление',
      'aria.tools': 'Инструменты калькулятора',
      'aria.close': 'Закрыть',

      'tools.history': 'История',
      'tools.help': 'Справка',
      'tools.setup': 'Настройка',

      'brand.tagline': 'веб-версия',
      'brand.lead': 'Реалистичный де-брендированный корпус, живые кнопки — и собственный точный движок: дроби, радикалы, π, степени и тригонометрия.',

      'underCalc': 'Клик мышью по клавишам или ввод с клавиатуры. <kbd>Enter</kbd> = «=», <kbd>Backspace</kbd> = DEL, <kbd>Esc</kbd> = AC, <kbd>↑</kbd>/<kbd>↓</kbd> — переход между ячейками шаблона.',

      'examples.title': 'Попробовать',
      'examples.screen': '3√3/2 + √2/3 — пример с экрана',

      'help.title': 'Справочник',

      'history.title': 'История',
      'history.note': 'Нажмите на запись, чтобы вернуть её на экран.',
      'history.empty': 'Вычислений пока нет.',
      'history.clear': 'Очистить историю',
      'history.done': 'Готово',

      'features.title': 'Что умеет движок',
      'features.fractions': '<b>Дроби столбиком</b> — обычные и смешанные, любая вложенность, точные до BigInt.',
      'features.radicals': '<b>Радикалы и π</b> — <span class="eq">3√3/2 + √2/3 → (9√3 + 2√2)/6</span>, <span class="eq">1/(√3−1) → (1+√3)/2</span>.',
      'features.powers': '<b>Степени, корни, логарифмы</b> — x², x³, xʸ, ⁿ√, ∛, log, ln, logₐb, 10ˣ, eˣ.',
      'features.trig': '<b>Тригонометрия</b> — DEG/RAD/GRAD, точные значения (sin 30° = 1/2, cos 30° = √3/2), обратные и гиперболические.',
      'features.native': '<b>Как на калькуляторе</b> — S⇔D, Ans, память M+, M−, переменные A–F, X, Y, факториал, %, nPr/nCr, история.',

      'tips.title': 'Подсказки',
      'tips.frac.dt': 'Дробь',
      'tips.frac.dd': 'клавиша <b>a/b</b>: вводишь числитель, затем <kbd>↓</kbd> или <kbd>→</kbd> — знаменатель. <kbd>Shift</kbd> + <b>a/b</b> — смешанная дробь.',
      'tips.replay.dt': 'Клавиши Replay',
      'tips.replay.dd': '<kbd>▲</kbd> и <kbd>▼</kbd> перемещают между ячейками дроби, степени или корня — из знаменателя сразу в числитель. Для истории есть отдельная кнопка.',
      'tips.pow.dt': 'Степень',
      'tips.pow.dd': 'введи основание и нажми <b>xʸ</b> — курсор прыгнет в показатель. <kbd>→</kbd> в конце показателя выводит из шаблона.',
      'tips.root.dt': 'Корень',
      'tips.root.dd': '<b>√</b> — сразу шаблон корня; <kbd>Shift</kbd>+<b>√</b> — ∛; <kbd>Shift</kbd>+<b>xʸ</b> — корень n-й степени.',
      'tips.sd.dt': 'S⇔D',
      'tips.sd.dd': 'переключает точную форму (дробь, √, π) и десятичную. <kbd>Shift</kbd>+<b>S⇔D</b> — смешанная/неправильная дробь.',
      'tips.kb.dt': 'Клавиатура',
      'tips.kb.dd': '<kbd>0-9</kbd>, <kbd>+ - * /</kbd>, <kbd>( )</kbd>, <kbd>^</kbd>, <kbd>r</kbd> √, <kbd>f</kbd> дробь, <kbd>p</kbd> π, <kbd>s c t</kbd> sin/cos/tan, <kbd>!</kbd>, <kbd>%</kbd>.',

      'settings.note': 'Основной режим <b>COMP</b> (вычисления) активен. Здесь — углы, вид дробей, оформление и язык.',
      'settings.skin.legend': 'Оформление',
      'settings.skin.photo': 'Фото — реалистичный корпус Casio',
      'settings.skin.minimal': 'Минимализм — чистый CSS-корпус',
      'settings.lang.legend': 'Язык',
      'settings.lang.en': 'English',
      'settings.lang.ru': 'Русский',
      'settings.angle.legend': 'Единица измерения углов',
      'settings.angle.deg': 'Градусы (DEG) — по умолчанию',
      'settings.angle.rad': 'Радианы (RAD)',
      'settings.angle.grad': 'Грады (GRAD)',
      'settings.frac.legend': 'Точные дроби в результате',
      'settings.frac.improper': 'Неправильные (5/3)',
      'settings.frac.mixed': 'Смешанные (1 2/3)',
      'settings.install': 'Установить приложение',
      'settings.done': 'Готово',

      'toast.memAdd': 'M+ → прибавлено в память M',
      'toast.memSub': 'M− → вычтено из памяти M',
      'toast.exactUnavailable': 'Точная форма недоступна',
      'toast.mixedOn': 'Дроби: смешанные (1 2/3)',
      'toast.mixedOff': 'Дроби: неправильные (5/3)',
      'toast.clr': 'CLR: память, переменные и история очищены',
      'toast.historyCleared': 'История очищена',
      'toast.fact': 'FACT:',
      'toast.factNone': 'FACT: нет значения для разложения',
      'toast.factInt': 'FACT работает только для целых чисел ≥ 2',
      'toast.factBig': 'FACT: число слишком большое',
      'toast.saved': 'Сохранено → {name}',
      'toast.ranint': 'RanInt — не реализовано',
      'toast.alphaNone': 'ALPHA: для этой клавиши нет функции',
      'toast.ins': 'INS — вставка (режим по умолчанию)',
      'toast.comma': 'Запятая (,) — не реализована',
      'toast.pressEq': 'Сначала нажми =',
      'toast.dms': '°′″ — ввод градусов/минут/секунд не реализован',
      'toast.drg': 'DRG▶ — конвертация углов не реализована',
      'toast.stat': 'STAT — режим статистики не реализован (только COMP)',
      'toast.pol': 'Pol — не реализовано',
      'toast.rec': 'Rec — не реализовано',
    },
  };

  function normalize(lang) {
    return LANGS.indexOf(lang) >= 0 ? lang : DEFAULT_LANG;
  }
  function storedLang() {
    try { return global.localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }
  let current = normalize(storedLang());

  function t(key, vars) {
    let s = DICT[current] && DICT[current][key];
    if (s == null) s = DICT[DEFAULT_LANG][key];
    if (s == null) return key;
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
    }
    return s;
  }

  function apply(root) {
    const scope = root || document;
    for (const el of scope.querySelectorAll('[data-i18n]')) {
      el.textContent = t(el.getAttribute('data-i18n'));
    }
    for (const el of scope.querySelectorAll('[data-i18n-html]')) {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    }
    for (const el of scope.querySelectorAll('[data-i18n-title]')) {
      el.title = t(el.getAttribute('data-i18n-title'));
    }
    for (const el of scope.querySelectorAll('[data-i18n-aria-label]')) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
    }
    for (const el of scope.querySelectorAll('[data-i18n-content]')) {
      el.setAttribute('content', t(el.getAttribute('data-i18n-content')));
    }
    document.documentElement.lang = current;
    document.title = t('app.title');
  }

  function setLang(lang, persist) {
    current = normalize(lang);
    if (persist !== false) {
      try { global.localStorage.setItem(STORAGE_KEY, current); } catch (e) { /* private mode */ }
    }
    apply(document);
    return current;
  }

  function getLang() { return current; }

  function keyTitle(title) {
    if (title && typeof title === 'object') return title[current] || title.en || title.ru || '';
    return title == null ? '' : String(title);
  }

  const api = { t, apply, setLang, getLang, keyTitle, normalize, LANGS, DEFAULT_LANG, STORAGE_KEY };
  global.FXI18n = api;

  // Body scripts run at the end of the document: safe to translate immediately.
  apply(document);
})(typeof window !== 'undefined' ? window : globalThis);
