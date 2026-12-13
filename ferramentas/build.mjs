/**
 * =====================================================================
 * BUILD.MJS - GERA OS ARQUIVOS MINIFICADOS DO SITE
 * =====================================================================
 *
 * As páginas carregam versões compactadas (sem comentários e espaços)
 * para abrir mais rápido. Os arquivos que você edita continuam legíveis:
 *
 *   assets/css/site.css   ->  assets/css/site.min.css
 *   assets/js/site.js     ->  assets/js/site.min.js
 *   classes do Tailwind   ->  assets/css/tailwind.min.css
 *   folhas da home        ->  assets/css/home.min.css
 *
 * Como usar (na pasta do site, uma vez: npm install):
 *     npm run build
 *
 * Rode depois de mudar o site.css, o site.js, classes Tailwind ou folhas da home.
 * =====================================================================
 */
import { build, transform } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(raiz);

// 1. CSS e JS próprios: tira comentários e espaços, mantém compatível com navegadores de 2020 em diante
await build({
    entryPoints: { 'assets/css/site.min': 'assets/css/site.css', 'assets/js/site.min': 'assets/js/site.js' },
    outdir: '.',
    minify: true,
    target: ['chrome80', 'safari13', 'firefox78', 'edge80'],
    legalComments: 'none',
    logLevel: 'info',
});

// 2. Tailwind: gera só as classes usadas nas páginas e nos scripts
const cliTailwind = path.join(raiz, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
execFileSync(process.execPath, [cliTailwind, '-c', 'ferramentas/tailwind.config.js',
    '-i', 'ferramentas/tailwind-entrada.css', '-o', 'assets/css/tailwind.min.css',
    '--minify'], { stdio: 'inherit', cwd: raiz });

// 3. Home page: agrupa as folhas de estilo na mesma ordem em que eram carregadas
const folhasHome = [
    'assets/vendor/remixicon/remixicon-site.css',
    'assets/css/site.min.css',
    'assets/css/tailwind.min.css',
    'assets/css/fonte.css',
    'assets/css/nova.css',
    'assets/css/paginas.css',
    'assets/css/mobile.css',
];
const cssRemix = readFileSync(path.join(raiz, folhasHome[0]), 'utf8');
const cssHome = folhasHome.map((arquivo) => readFileSync(path.join(raiz, arquivo), 'utf8')).join('\n')
    .replace('url("remixicon-site.woff2")', 'url("../vendor/remixicon/remixicon-site.woff2")');
const resultadoCssHome = await transform(cssHome, {
    loader: 'css',
    minify: true,
    target: ['chrome80', 'safari13', 'firefox78', 'edge80'],
});
const licencaRemix = cssRemix.match(/\/\*[\s\S]*?\*\//);
writeFileSync(path.join(raiz, 'assets/css/home.min.css'),
    (licencaRemix ? licencaRemix[0] + '\n' : '') + resultadoCssHome.code);

// 4. OCR totalmente local: worker, WebAssembly, modelo de inglês e licenças
const ocrDir = path.join(raiz, 'admin', 'assets', 'ocr');
const coreDir = path.join(ocrDir, 'core');
const idiomaDir = path.join(ocrDir, 'lang');
mkdirSync(coreDir, { recursive: true });
mkdirSync(idiomaDir, { recursive: true });
copyFileSync(path.join(raiz, 'node_modules', 'tesseract.js', 'dist', 'tesseract.min.js'),
    path.join(ocrDir, 'tesseract.min.js'));
copyFileSync(path.join(raiz, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js'),
    path.join(ocrDir, 'worker.min.js'));
for (const arquivo of [
    'tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm',
    'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm',
]) {
    copyFileSync(path.join(raiz, 'node_modules', 'tesseract.js-core', arquivo),
        path.join(coreDir, arquivo));
}
copyFileSync(path.join(raiz, 'node_modules', '@tesseract.js-data', 'eng', '4.0.0', 'eng.traineddata.gz'),
    path.join(idiomaDir, 'eng.traineddata.gz'));
copyFileSync(path.join(raiz, 'node_modules', 'tesseract.js', 'LICENSE.md'),
    path.join(ocrDir, 'LICENSE-tesseract.js.md'));
copyFileSync(path.join(raiz, 'node_modules', 'tesseract.js-core', 'LICENSE'),
    path.join(ocrDir, 'LICENSE-tesseract.js-core.txt'));
copyFileSync(path.join(raiz, 'node_modules', '@tesseract.js-data', 'eng', 'package.json'),
    path.join(ocrDir, 'LICENSE-eng-package.json'));
copyFileSync(path.join(raiz, 'node_modules', '@tesseract.js-data', 'eng', 'README.md'),
    path.join(ocrDir, 'README-eng-data.md'));
