// 将 content script 打包为单文件 IIFE（无动态 import），由 Chrome 原生注入。
// 背景：crxjs v2 beta 的「loader + 动态 import()」模式会被严格 CSP 页面
// （如 scys.com、GitHub 等）的 script-src 拦截，导致页内 UI 完全不加载；
// 单文件 IIFE 由 Chrome 注入执行，不受页面 CSP 影响。
// 产物输出到 public/content-script.js，随 vite build 一并拷贝到 dist/。
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** css 以文本形式内联（供 Shadow DOM 注入），兼容 vite 风格的 ?inline query */
const cssTextPlugin = {
  name: 'css-text',
  setup(build) {
    build.onLoad({ filter: /\.css(\?.*)?$/ }, (args) => {
      const file = args.path.replace(/\?.*$/, '');
      return { contents: fs.readFileSync(file, 'utf8'), loader: 'text' };
    });
  },
};

await esbuild.build({
  entryPoints: [path.join(root, 'src/content/index.ts')],
  outfile: path.join(root, 'public/content-script.js'),
  bundle: true,
  format: 'iife',
  target: ['chrome110'],
  minify: false,
  alias: { '@': path.join(root, 'src') },
  plugins: [cssTextPlugin],
  logLevel: 'info',
});

console.log('[build-content] content-script.js generated');
