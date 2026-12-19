#!/usr/bin/env node
/**
 * Build a single, fully self-contained HTML file from index.html.
 *
 * - Inlines local stylesheets, scripts and images (img src / source srcset).
 * - Strips manifest and apple-touch-icon links (they cannot work from file://).
 * - Uses Node built-ins only, no npm dependencies.
 *
 * Usage: node tools/build-single.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTML_DIR = ROOT;
const ENTRY = path.join(HTML_DIR, 'index.html');
const OUT_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(OUT_DIR, 'fx-82es-plus.html');

const PLACEHOLDER_IMAGE =
  'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221%22 height=%221%22/%3E';

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf'
};

const warnings = [];
function warn(message) {
  warnings.push(message);
  console.warn('  warn  ' + message);
}

function rel(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

function hasScheme(ref) {
  return /^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('//');
}

function isInlineRef(ref) {
  const value = ref.trim();
  return value === '' || value.startsWith('#') || /^data:/i.test(value) || /^mailto:/i.test(value);
}

/** Resolve a local URL against the source HTML. Returns null for remote/inline refs. */
function localPath(ref) {
  const value = ref.trim();
  if (!value || hasScheme(value) || value.startsWith('#')) return null;
  const match = /^([^?#]*)([?#].*)?$/.exec(value);
  let pathname = match ? match[1] : value;
  if (!pathname) return null;
  try { pathname = decodeURIComponent(pathname); } catch (err) { /* keep raw */ }
  if (pathname.startsWith('/')) pathname = pathname.replace(/^\/+/, '');
  return path.resolve(HTML_DIR, pathname);
}

function mimeFor(file) {
  return MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

/** Read an asset, treating a zero-byte file (still being written) as unavailable. */
async function readAsset(file) {
  const buffer = await readFile(file);
  if (buffer.length === 0) throw new Error('empty asset');
  return buffer;
}

/** Read a local file and return a data: URI, or null when missing. */
async function toDataUri(ref, context) {
  const file = localPath(ref);
  if (!file) return null;
  try {
    const buffer = await readAsset(file);
    return 'data:' + mimeFor(file) + ';base64,' + buffer.toString('base64');
  } catch (err) {
    warn('missing or empty ' + context + ': ' + rel(file) + ' (skipped)');
    return null;
  }
}

function getAttr(tag, name) {
  const re = new RegExp(
    '(?<![\\w-])' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'>]+))',
    'i'
  );
  const match = re.exec(tag);
  if (!match) return null;
  return match[1] !== undefined ? match[1] : match[2] !== undefined ? match[2] : match[3];
}

function setAttr(tag, name, value) {
  const re = new RegExp(
    '(\\s+' + name + '\\s*=\\s*)(?:"[^"]*"|\'[^\']*\'|[^\\s"\'>]+)',
    'i'
  );
  if (re.test(tag)) {
    return tag.replace(re, (match, prefix) => prefix + '"' + value + '"');
  }
  return tag.replace(/\s*(\/?)>$/, (match, slash) => ' ' + name + '="' + value + '"' + (slash ? ' /' : '') + '>');
}

function removeAttr(tag, name) {
  const re = new RegExp(
    '\\s' + name + '\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s"\'>]+)',
    'i'
  );
  return tag.replace(re, '');
}

/** Run an async handler over every regex match, rebuilding the string. */
async function transformTags(html, regex, handler) {
  const parts = [];
  let last = 0;
  let match;
  regex.lastIndex = 0;
  while ((match = regex.exec(html)) !== null) {
    parts.push(html.slice(last, match.index));
    parts.push(await handler(match[0], match));
    last = match.index + match[0].length;
    if (match[0].length === 0) regex.lastIndex++;
  }
  parts.push(html.slice(last));
  return parts.join('');
}

async function handleLink(tag) {
  const href = getAttr(tag, 'href');
  if (href === null) return tag;
  const relValue = (getAttr(tag, 'rel') || '').toLowerCase();
  const value = href.trim();

  if (/\bmanifest\b/.test(relValue) || relValue.includes('apple-touch-icon') || relValue.includes('canonical')) {
    warn('stripped <link rel="' + relValue + '"> for the single-file build');
    return '';
  }

  if (isInlineRef(value)) return tag;

  const rels = relValue.split(/\s+/);
  if (rels.includes('stylesheet')) {
    const file = localPath(value);
    if (!file) {
      warn('removed external stylesheet: ' + value);
      return '';
    }
    try {
      const css = await readFile(file, 'utf8');
      if (/<\/style/i.test(css)) warn('stylesheet contains a literal </style sequence: ' + rel(file));
      const media = getAttr(tag, 'media');
      const mediaAttr = media ? ' media="' + media.replace(/"/g, '&quot;') + '"' : '';
      return '<style' + mediaAttr + '>\n' + css + '\n</style>';
    } catch (err) {
      warn('missing stylesheet: ' + rel(file) + ' (removed)');
      return '';
    }
  }

  const dataUri = await toDataUri(value, 'link target');
  if (dataUri) return setAttr(tag, 'href', dataUri);
  warn('removed unresolvable <link> href: ' + value);
  return '';
}

async function handleScript(tag, match) {
  const attrs = match[1] || '';
  if (!/(?<![\w-])src\s*=/i.test(attrs)) return tag;

  const src = (getAttr(attrs, 'src') || '').trim();
  if (isInlineRef(src)) return tag;

  const file = localPath(src);
  if (!file) {
    warn('removed external script: ' + src);
    return '';
  }

  try {
    const code = await readFile(file, 'utf8');
    if (/<\/script/i.test(code)) {
      warn('script contains </script, escaped: ' + rel(file));
    }
    const cleanAttrs = removeAttr(attrs, 'src').replace(/\s+$/, '');
    const safeCode = code.replace(/<\/script/gi, '<\\/script');
    return '<script' + cleanAttrs + '>\n' + safeCode + '\n</script>';
  } catch (err) {
    warn('missing script: ' + rel(file) + ' (removed)');
    return '';
  }
}

/** Split a srcset value into candidates without breaking data: URIs. */
function splitSrcset(value) {
  const out = [];
  let current = '';
  let inDescriptor = false;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (/\s/.test(ch)) inDescriptor = current.trim() !== '';
    if (ch === ',') {
      const isDataUri = /^data:/i.test(current.trim());
      if (inDescriptor || !isDataUri) {
        if (current.trim()) out.push(current.trim());
        current = '';
        inDescriptor = false;
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

async function inlineSrcset(value) {
  const kept = [];
  for (const candidate of splitSrcset(value)) {
    const text = candidate.trim();
    if (!text) continue;
    const match = /^(\S+)([\s\S]*)$/.exec(text);
    if (!match) continue;
    const url = match[1];
    const descriptor = match[2] || '';
    if (isInlineRef(url)) {
      kept.push(text);
      continue;
    }
    if (hasScheme(url)) {
      warn('removed external srcset candidate: ' + url);
      continue;
    }
    const file = localPath(url);
    if (!file) continue;
    try {
      const buffer = await readAsset(file);
      kept.push('data:' + mimeFor(file) + ';base64,' + buffer.toString('base64') + descriptor);
    } catch (err) {
      warn('missing or empty image: ' + rel(file) + ' (dropped from srcset)');
    }
  }
  return kept;
}

/** Resolve the first existing local fallback found in an inline onerror handler. */
async function fallbackFromHandler(handler) {
  const re = /(?:this|self)\.src\s*=\s*(['"])([^'"]+)\1/gi;
  let match;
  while ((match = re.exec(handler)) !== null) {
    const ref = match[2].trim();
    if (isInlineRef(ref)) return ref;
    if (hasScheme(ref)) continue;
    const file = localPath(ref);
    if (!file) continue;
    try {
      const buffer = await readAsset(file);
      return 'data:' + mimeFor(file) + ';base64,' + buffer.toString('base64');
    } catch (err) {
      /* try the next fallback */
    }
  }
  return null;
}

async function handleImage(tag) {
  let out = tag;
  const onerror = getAttr(out, 'onerror');
  let missing = false;
  let missingFile = null;

  const src = getAttr(out, 'src');
  if (src !== null) {
    const value = src.trim();
    if (!isInlineRef(value)) {
      const file = localPath(value);
      if (!file) {
        warn('removed external image: ' + value);
        out = setAttr(out, 'src', PLACEHOLDER_IMAGE);
      } else {
        try {
          const buffer = await readAsset(file);
          out = setAttr(out, 'src', 'data:' + mimeFor(file) + ';base64,' + buffer.toString('base64'));
        } catch (err) {
          missing = true;
          missingFile = file;
        }
      }
    }
  }

  if (missing) {
    const fallback = onerror ? await fallbackFromHandler(onerror) : null;
    if (fallback) {
      warn('missing or empty image: ' + rel(missingFile) + ' (inlined onerror fallback instead)');
      out = setAttr(out, 'src', fallback);
    } else {
      warn('missing or empty image: ' + rel(missingFile) + ' (placeholder used)');
      out = setAttr(out, 'src', PLACEHOLDER_IMAGE);
    }
  }

  /* The fallback handler is local-only; with everything inlined it can never fire usefully. */
  if (onerror !== null) out = removeAttr(out, 'onerror');

  const srcset = getAttr(out, 'srcset');
  if (srcset !== null) {
    const kept = await inlineSrcset(srcset);
    out = kept.length ? setAttr(out, 'srcset', kept.join(', ')) : removeAttr(out, 'srcset');
    if (!kept.length) warn('all srcset candidates were unavailable (attribute removed)');
  }

  return out;
}

async function handleSource(tag) {
  let out = tag;

  const src = getAttr(out, 'src');
  if (src !== null) {
    const value = src.trim();
    if (!isInlineRef(value)) {
      const file = localPath(value);
      if (!file) {
        warn('removed external <source> src: ' + value);
        out = removeAttr(out, 'src');
      } else {
        try {
          const buffer = await readAsset(file);
          out = setAttr(out, 'src', 'data:' + mimeFor(file) + ';base64,' + buffer.toString('base64'));
        } catch (err) {
          warn('missing or empty <source> file: ' + rel(file) + ' (removed)');
          out = removeAttr(out, 'src');
        }
      }
    }
  }

  const srcset = getAttr(out, 'srcset');
  if (srcset !== null) {
    const kept = await inlineSrcset(srcset);
    out = kept.length ? setAttr(out, 'srcset', kept.join(', ')) : removeAttr(out, 'srcset');
    if (!kept.length) warn('all <source> srcset candidates were unavailable (attribute removed)');
  }

  if (getAttr(out, 'src') === null && getAttr(out, 'srcset') === null) {
    warn('removed empty <source> element');
    return '';
  }
  return out;
}

/** Collect url(...) targets from CSS while skipping strings/comments. */
function cssUrls(css) {
  const urls = [];
  let i = 0;
  while (i < css.length) {
    if (css.startsWith('/*', i)) {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? css.length : end + 2;
      continue;
    }
    if (css[i] === '"' || css[i] === "'") {
      const quote = css[i];
      i++;
      while (i < css.length && css[i] !== quote) {
        if (css[i] === '\\') i++;
        i++;
      }
      i++;
      continue;
    }
    if (/^url\(/i.test(css.slice(i, i + 4))) {
      let j = i + 4;
      while (j < css.length && /\s/.test(css[j])) j++;
      let value = '';
      if (css[j] === '"' || css[j] === "'") {
        const quote = css[j];
        j++;
        const start = j;
        while (j < css.length && css[j] !== quote) {
          if (css[j] === '\\') j++;
          j++;
        }
        value = css.slice(start, j);
        j++;
        while (j < css.length && css[j] !== ')') j++;
      } else {
        const start = j;
        while (j < css.length && css[j] !== ')') j++;
        value = css.slice(start, j).trim();
      }
      urls.push(value);
      i = j + 1;
      continue;
    }
    i++;
  }
  return urls;
}

/** Throw if any local/external network reference survived the inlining pass. */
function validate(html) {
  const problems = [];

  const scan = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, '$1$2')
    .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/gi, '$1$2');

  const allowed = (value) => isInlineRef(value);
  const attrRe = /(?<![\w-])(src|href|poster|data)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
  let match;
  while ((match = attrRe.exec(scan)) !== null) {
    const name = match[1].toLowerCase();
    const value = (match[2] !== undefined ? match[2] : match[3] !== undefined ? match[3] : match[4]) || '';
    if (!allowed(value)) {
      problems.push('<... ' + name + '="' + value.slice(0, 120) + '"> is not inlined');
    }
  }

  const srcsetRe = /(?<![\w-])srcset\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
  while ((match = srcsetRe.exec(scan)) !== null) {
    const value = match[1] !== undefined ? match[1] : match[2] !== undefined ? match[2] : match[3];
    for (const candidate of splitSrcset(value || '')) {
      const url = (candidate.trim().split(/\s+/)[0] || '');
      if (url && !allowed(url)) problems.push('srcset candidate is not inlined: ' + url.slice(0, 120));
    }
  }

  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  while ((match = styleRe.exec(html)) !== null) {
    const css = match[1];
    if (/@import\b/i.test(css)) problems.push('inlined CSS still contains @import');
    for (const url of cssUrls(css)) {
      if (!allowed(url)) problems.push('CSS url() reference is not inlined: ' + url.slice(0, 120));
    }
  }

  if (problems.length) {
    const unique = [...new Set(problems)];
    throw new Error('self-containment check failed:\n  - ' + unique.join('\n  - '));
  }
}

async function main() {
  console.log('Building single-file calculator from ' + rel(ENTRY));

  let html;
  try {
    html = await readFile(ENTRY, 'utf8');
  } catch (err) {
    throw new Error('cannot read index.html: ' + err.message);
  }

  html = await transformTags(html, /<link\b[^>]*>/gi, handleLink);
  html = await transformTags(html, /<script\b([^>]*)>([\s\S]*?)<\/script>/gi, handleScript);
  html = await transformTags(html, /<img\b[^>]*>/gi, handleImage);
  html = await transformTags(html, /<source\b[^>]*>/gi, handleSource);

  validate(html);

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(OUT_FILE, html, 'utf8');

  const bytes = Buffer.byteLength(html, 'utf8');
  const mib = bytes / (1024 * 1024);
  console.log('Wrote ' + rel(OUT_FILE) + ' (' + bytes.toLocaleString('en-US') + ' bytes, ' + mib.toFixed(2) + ' MiB)');
  if (warnings.length) {
    console.log('Completed with ' + warnings.length + ' warning(s).');
  } else {
    console.log('No warnings.');
  }
}

main().catch((err) => {
  console.error('Build failed: ' + err.message);
  process.exitCode = 1;
});
