// E2E 测试用 mock OpenAI SSE 服务：验证 content → background → 模型流式 → content 渲染 全链路
import http from 'node:http';

const PORT = 8787;

http
  .createServer((req, res) => {
    console.log(`[mock] ${req.method} ${req.url}`);
    // E2E 测试页：可控结构的划词目标页面
    if (req.method === 'GET' && req.url.startsWith('/test')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>PageLens E2E Test</title></head>
<body style="margin:60px;font:16px sans-serif;max-width:640px">
<h1>测试页面</h1>
<p id="target">${'PageLens 端到端测试段落。'.repeat(12)}</p>
<p>第二段文字用于滚动边界验证。</p>
</body></html>`);
      return;
    }
    if (req.method === 'POST' && req.url.includes('/chat/completions')) {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        console.log('[mock] request body:', body.slice(0, 300));
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        const chunks = ['你', '好', '，', '这', '是', '端', '到', '端', '测', '试', '内', '容', '。'];
        let i = 0;
        const timer = setInterval(() => {
          if (i < chunks.length) {
            const payload = JSON.stringify({ choices: [{ delta: { content: chunks[i++] } }] });
            res.write(`data: ${payload}\n\n`);
          } else {
            res.write('data: [DONE]\n\n');
            clearInterval(timer);
            res.end();
            console.log('[mock] stream done');
          }
        }, 80);
        // 注意：必须监听响应的 close（连接断开），不能用 req 的 close——
        // Node 16+ 请求体读完即触发 req 'close'，会把写流的定时器误清
        res.on('close', () => {
          if (!res.writableEnded) {
            console.log('[mock] client disconnected early');
            clearInterval(timer);
          }
        });
      });
    } else {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(PORT, '127.0.0.1', () => {
    console.log(`[mock] listening on http://127.0.0.1:${PORT}`);
  });
