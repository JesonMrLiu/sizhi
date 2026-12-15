// E2E 测试：CDP 驱动 Chrome（--load-extension + --remote-debugging-port）
// 链路：页面造选区 → SW 发 CONTEXT_MENU_TRIGGER → content 浮窗 → mock 模型流式 → 截图验证
// 前置：mock-openai.mjs 已启动；chrome 以 dist 扩展 + 9222 调试端口启动并打开 https://example.com
import fs from 'node:fs';

const CDP_PORT = 9222;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const consoleLogs = [];

class Cdp {
  constructor(wsUrl, label) {
    this.label = label;
    this.id = 0;
    this.pending = new Map();
    this.handlers = [];
    this.ws = new WebSocket(wsUrl);
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        const text = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
        consoleLogs.push(`[${this.label}] ${text}`);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        consoleLogs.push(`[${this.label}][EXC] ${msg.params.exceptionDetails?.text} ${msg.params.exceptionDetails?.exception?.description || ''}`);
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error('evaluate failed: ' + JSON.stringify(res.exceptionDetails).slice(0, 500));
    }
    return res.result?.value;
  }
}

async function waitForChrome() {
  for (let i = 0; i < 20; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const targets = await res.json();
      if (targets.length > 0) return targets;
    } catch {
      // chrome 未就绪
    }
    await sleep(500);
  }
  throw new Error('chrome debug port not reachable');
}

const targets = await waitForChrome();
console.log('[e2e] targets:', targets.map((t) => `${t.type}:${t.url.slice(0, 60)}`).join(' | '));

const pageTarget = targets.find((t) => t.type === 'page');
if (!pageTarget) throw new Error('page target not found');
const swCandidates = targets.filter((t) => t.type === 'service_worker' && t.url.includes('chrome-extension'));
if (swCandidates.length === 0) throw new Error('no service worker targets (extension not loaded?)');

const page = new Cdp(pageTarget.webSocketDebuggerUrl, 'page');
await page.ready;
await page.send('Runtime.enable');
await page.send('Page.enable');

// 在多个 SW 中识别 PageLens 的（manifest.name 匹配）
let sw = null;
for (const candidate of swCandidates) {
  const conn = new Cdp(candidate.webSocketDebuggerUrl, 'sw-probe');
  await conn.ready;
  await conn.send('Runtime.enable');
  try {
    const name = await conn.evaluate('chrome.runtime.getManifest().name');
    console.log('[e2e] probe', candidate.url.slice(0, 70), '→', name);
    if (name === 'PageLens') {
      conn.label = 'sw';
      sw = conn;
      break;
    }
  } catch {
    // 非扩展 SW，跳过
  }
}
if (!sw) throw new Error('PageLens service worker not found');

// 1. SW：写入 mock 模型桥接配置
const setResult = await sw.evaluate(`
  (async () => {
    await chrome.storage.local.set({
      ai_summary_models: [{
        id: 999, name: 'mock-model', baseUrl: 'http://127.0.0.1:8787', apiKey: 'test-key',
        model: 'mock-model', maxTokens: 200, temperature: 0.7, fullUrl: false, isDefault: 1, isActive: 1,
      }],
      ai_summary_last_model_id: 999,
      ai_summary_floating_ball_enabled: '1',
      ai_summary_selection_toolbar_enabled: '1',
    });
    const all = await chrome.storage.local.get(null);
    return Object.keys(all).join(',');
  })()
`);
console.log('[e2e] storage keys:', setResult);

// 2. 导航到可控测试页（注册已完成，注入生效）并等待
await page.send('Page.navigate', { url: 'http://127.0.0.1:8787/test' });
await sleep(2500);

// 确认 content script 已注入：ping EXTRACT（content 有该 listener）
const tabIdEarly = await sw.evaluate(`
  (async () => {
    const tabs = await chrome.tabs.query({ url: 'http://127.0.0.1:8787/*' });
    return tabs[0]?.id ?? null;
  })()
`);
const ping = await sw.evaluate(`
  chrome.tabs.sendMessage(${tabIdEarly}, { type: 'EXTRACT' })
    .then((r) => 'alive, keys=' + Object.keys(r || {}).join(','))
    .catch((e) => 'pingError: ' + e.message)
`);
console.log('[e2e] content script ping:', ping);

// 3. page：拿选区目标坐标，然后用 CDP 模拟真实鼠标拖选
const coords = await page.evaluate(`
  (() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && node.textContent.trim().length < 20) node = walker.nextNode();
    if (!node) return null;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    return {
      x1: Math.round(rect.left + 4),
      y1: Math.round(rect.top + rect.height / 2),
      x2: Math.round(rect.left + Math.min(280, rect.width * 0.7)),
      y2: Math.round(rect.top + rect.height / 2),
    };
  })()
`);
console.log('[e2e] drag coords:', JSON.stringify(coords));
if (!coords) throw new Error('no text node to select');

await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: coords.x1, y: coords.y1, button: 'left', buttons: 1, clickCount: 1 });
for (let x = coords.x1 + 20; x <= coords.x2; x += 20) {
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: coords.y1, button: 'left', buttons: 1 });
}
await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: coords.x2, y: coords.y2, button: 'left', buttons: 0, clickCount: 1 });
await sleep(600);

// 鼠标拖选兜底：若模拟拖选未产生选区，用 Selection API 直接构造
const selected = await page.evaluate(`
  window.getSelection().toString().slice(0, 40) ||
  (() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && node.textContent.trim().length < 20) node = walker.nextNode();
    if (!node) return '';
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, Math.min(40, node.textContent.length));
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return sel.toString().slice(0, 40) || 'EMPTY';
  })()
`);
console.log('[e2e] selected text:', selected);

// 4. SW：向该 tab 发送右键菜单指令（触发浮窗总结）
const tabId = await sw.evaluate(`
  (async () => {
    const tabs = await chrome.tabs.query({ url: 'http://127.0.0.1:8787/*' });
    return tabs[0]?.id ?? null;
  })()
`);
console.log('[e2e] tab id:', tabId);
if (!tabId) throw new Error('tab not found');

await sw.evaluate(`
  chrome.tabs.sendMessage(${tabId}, { type: 'CONTEXT_MENU_TRIGGER', action: 'summarize' })
    .then((r) => 'sent: ' + JSON.stringify(r))
    .catch((e) => 'sendError: ' + e.message)
`);

// 5. 等流式完成（13 chunks × 80ms + 余量）
await sleep(4000);

// 5.5 对照实验：SW 里直接用同款 fetch 读 mock SSE 流，验证网络层是否可用
const directFetch = await sw.evaluate(`
  (async () => {
    try {
      const r = await fetch('http://127.0.0.1:8787/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'm', messages: [{ role: 'user', content: 'hi' }], stream: true }),
      });
      const reader = r.body.getReader();
      const { value } = await reader.read();
      return 'ok: ' + new TextDecoder().decode(value).slice(0, 80);
    } catch (e) {
      return 'fail: ' + e.message;
    }
  })()
`);
console.log('[e2e] SW direct fetch test:', directFetch);

// 6. 截图
const shot = await page.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync('e2e-popup.png', Buffer.from(shot.data, 'base64'));
console.log('[e2e] screenshot saved: e2e-popup.png');

console.log('\n===== CONSOLE LOGS =====');
for (const line of consoleLogs) console.log(line);
process.exit(0);
