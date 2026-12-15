// 精简诊断脚本：连 SW → 写模型配置 → scripting 造选区 → 触发划词总结 → 采集 SW/页面 console
import fs from 'node:fs';

const CDP_PORT = 9222;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const timeout = (ms, tag) => new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT: ' + tag)), ms));

const logs = [];

class Cdp {
  constructor(wsUrl, label) {
    this.label = label;
    this.id = 0;
    this.pending = new Map();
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
        if (text.includes('PageLens')) logs.push(`[${this.label}] ${text}`);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        logs.push(`[${this.label}][EXC] ${(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || '').slice(0, 300)}`);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails).slice(0, 400));
    return res.result?.value;
  }
}

const targets = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`).then((r) => r.json());
const pageTarget = targets.find((t) => t.type === 'page');
const swTarget = targets.find((t) => t.type === 'service_worker' && t.url.includes('service-worker'));
if (!swTarget) throw new Error('PageLens SW target not found');

const sw = new Cdp(swTarget.webSocketDebuggerUrl, 'sw');
await Promise.race([sw.ready, timeout(5000, 'sw ws')]);
await sw.send('Runtime.enable');

// 1. 写 mock 模型配置
const keys = await Promise.race([
  sw.evaluate(`
    (async () => {
      await chrome.storage.local.set({
        ai_summary_models: [{ id: 999, name: 'mock-model', baseUrl: 'http://127.0.0.1:8787', apiKey: 'test-key',
          model: 'mock-model', maxTokens: 200, temperature: 0.7, fullUrl: false, isDefault: 1, isActive: 1 }],
        ai_summary_last_model_id: 999,
        ai_summary_floating_ball_enabled: '1',
        ai_summary_selection_toolbar_enabled: '1',
      });
      return 'storage ok';
    })()
  `),
  timeout(5000, 'storage set'),
]);
console.log('[diag] storage:', keys);

// 2. 取 tabId 并刷新页面（registerContentScripts 只对注册后加载的页面生效）
const tabId = await Promise.race([
  sw.evaluate(`(async () => (await chrome.tabs.query({ url: 'http://127.0.0.1:8787/*' }))[0]?.id ?? null)()`),
  timeout(5000, 'tabs query'),
]);
console.log('[diag] tabId:', tabId);

await Promise.race([
  sw.evaluate(`chrome.tabs.reload(${tabId}).then(() => 'reloaded')`),
  timeout(5000, 'reload'),
]);
await sleep(3000);

const sel = await Promise.race([
  sw.evaluate(`
    chrome.scripting.executeScript({
      target: { tabId: ${tabId} },
      func: () => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node && node.textContent.trim().length < 20) node = walker.nextNode();
        if (!node) return 'NO_NODE';
        const range = document.createRange();
        range.setStart(node, 0);
        range.setEnd(node, Math.min(40, node.textContent.length));
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        return sel.toString().slice(0, 30);
      },
    }).then((r) => r[0]?.result)
      .catch((e) => 'injectError: ' + e.message);
  `),
  timeout(8000, 'executeScript'),
]);
console.log('[diag] selection:', sel);

// 3. 触发划词总结
const trigger = await Promise.race([
  sw.evaluate(`
    chrome.tabs.sendMessage(${tabId}, { type: 'CONTEXT_MENU_TRIGGER', action: 'summarize' })
      .then(() => 'sent').catch((e) => 'sendError: ' + e.message)
  `),
  timeout(5000, 'trigger'),
]);
console.log('[diag] trigger:', trigger);

// 4. 等流式
await sleep(5000);

// 5. 读诊断数据（推送结果 + 监听器收包 + 浮窗渲染快照）
const diag = await Promise.race([
  sw.evaluate(`chrome.storage.local.get(['pl_diag_last', 'pl_popup_last', 'pl_listener_seen']).then((r) => JSON.stringify({ push: r.pl_diag_last || null, listener: r.pl_listener_seen || null, popup: r.pl_popup_last || null }))`),
  timeout(5000, 'diag read'),
]);
console.log('[diag]', diag);

// 6. 截图（连 page target）
const pageConn = new Cdp(pageTarget.webSocketDebuggerUrl, 'page');
await Promise.race([pageConn.ready, timeout(5000, 'page ws')]);
await pageConn.send('Runtime.enable');
await pageConn.send('Page.enable');
const shot = await Promise.race([
  pageConn.send('Page.captureScreenshot', { format: 'png' }),
  timeout(8000, 'screenshot'),
]);
fs.writeFileSync('e2e-popup.png', Buffer.from(shot.data, 'base64'));
console.log('[diag] screenshot saved');

console.log('\n===== PAGLENS LOGS =====');
for (const line of logs) console.log(line);
process.exit(0);
