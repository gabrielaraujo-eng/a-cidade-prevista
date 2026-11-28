// Gera um único HTML que abre com dois cliques (sem servidor). O GitHub Pages usa os arquivos normais.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, relative, resolve } from 'node:path';

const root = resolve(dirname(new URL(import.meta.url).pathname), '..');
const IMPORT = /^import\s+(.+?)\s+from\s+'(.+?)';\s*$/gm;

function bundle(entry) {
  const done = new Set();
  const chunks = ['const __m = {};'];
  function visit(file) {
    if (done.has(file)) return;
    done.add(file);
    let code = readFileSync(file, 'utf8');
    for (const [, , path] of code.matchAll(IMPORT)) visit(join(dirname(file), path));
    const id = (f) => JSON.stringify(relative(root, f));
    code = code.replace(IMPORT, (_, what, path) => {
      const source = `__m[${id(join(dirname(file), path))}]`;
      if (what.startsWith('* as ')) return `const ${what.slice(5)} = ${source};`;
      if (what.startsWith('{')) return `const ${what} = ${source};`;
      return `const ${what} = ${source}.default;`;
    });
    const names = [];
    code = code.replace(/^export default /gm, '__e.default = ')
      .replace(/^export (async function|function|const|let) (\w+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; })
      .replace(/new Worker\(new URL\('\.\/worker\.js', import\.meta\.url\), \{ type: 'module' \}\)/, 'null');
    if (/^export /m.test(code)) throw new Error(`export não tratado em ${file}`);
    const getters = names.map((n) => `Object.defineProperty(__e, '${n}', { get: () => ${n} });`).join('\n');
    chunks.push(`__m[${id(file)}] = (() => { const __e = {};\n${code}\n${getters}\nreturn __e; })();`);
  }
  visit(join(root, entry));
  return `(() => {\n${chunks.join('\n')}\n})();`;
}

const safe = (js) => js.replace(/<\/script/gi, '<\\/script');
const css = ['base', 'screens', 'board', 'seo'].map((n) => readFileSync(join(root, `css/${n}.css`), 'utf8')).join('\n');
const worker = JSON.stringify(bundle('js/ai/worker.js'));
const html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/\s*<link rel="stylesheet"[^>]*>/g, '')
  .replace('</head>', () => `<style>\n${css}\n</style>\n</head>`)
  .replace('<script type="module" src="js/main.js"></script>',
    () => `<script>globalThis.__WORKER_SOURCE__ = ${safe(worker)};</script>\n<script>\n${safe(bundle('js/main.js'))}\n</script>`);
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/a-cidade-prevista.html'), html);
console.log('dist/a-cidade-prevista.html');
