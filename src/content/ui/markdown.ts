// 轻量 Markdown 渲染器（浮窗结果展示用）
// 仅支持常用语法：标题/粗体/斜体/行内代码/代码块/有序无序列表/引用/链接/段落
// 所有动态内容先转义，防 XSS

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 是否为表格行：以 | 包裹的单元格行 */
function isTableRow(line: string): boolean {
  const t = line.trim();
  return t.startsWith('|') && t.endsWith('|') && t.includes('|', 1);
}

/** 是否为表格分隔行：| --- | :---: | 形式 */
function isTableSeparator(line: string): boolean {
  const t = line.trim();
  if (!t.includes('|') || !t.includes('-')) return false;
  return /^(\|\s*)*:?-{2,}:?\s*(\|\s*:?-+)*\|?$/.test(t) || /^\|(\s*:?-+:?\s*\|)+$/.test(t);
}

/** 解析一行表格为单元格数组（已转义 + 行内渲染） */
function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => renderInline(escapeHtml(cell.trim())));
}

/** 生成表格 HTML（外层容器支持横向滚动） */
function renderTable(header: string[], rows: string[][]): string {
  const th = header.map((c) => `<th>${c}</th>`).join('');
  const trs = rows
    .map((row) => {
      // 列数不足时补空单元格
      const cells = header.map((_, i) => `<td>${row[i] ?? ''}</td>`).join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');
  return `<div class="pl-table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table></div>`;
}

/** 行内元素渲染（输入已转义） */
function renderInline(escaped: string): string {
  let t = escaped;
  // 行内代码（先处理，避免其他规则破坏代码内容）
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  // 粗体 **x**
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // 斜体 *x*
  t = t.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  // 链接 [text](http...) 仅允许 http/https
  t = t.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  return t;
}

/**
 * 将 Markdown 文本渲染为 HTML 字符串。
 * 设计为可对「流式不完整文本」反复调用：未闭合的代码块按已收到的内容展示。
 */
export function renderMarkdown(src: string): string {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inCode = false;
  const codeLines: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li];
    const fence = raw.match(/^```(\w*)\s*$/);

    if (!inCode && fence) {
      closeList();
      inCode = true;
      codeLines.length = 0;
      continue;
    }

    if (inCode) {
      if (fence) {
        inCode = false;
        out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      } else {
        codeLines.push(raw);
      }
      continue;
    }

    // 标题
    const h = raw.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      closeList();
      const level = h[1].length;
      out.push(`<h${level}>${renderInline(escapeHtml(h[2]))}</h${level}>`);
      continue;
    }

    // 表格：当前行是表格行且下一行是分隔行
    if (isTableRow(raw) && li + 1 < lines.length && isTableSeparator(lines[li + 1])) {
      closeList();
      const header = parseTableRow(raw);
      li += 1; // 跳过分隔行
      const rows: string[][] = [];
      while (li + 1 < lines.length && isTableRow(lines[li + 1])) {
        li += 1;
        rows.push(parseTableRow(lines[li]));
      }
      out.push(renderTable(header, rows));
      continue;
    }

    // 引用（逐行独立块，简化处理）
    const quote = raw.match(/^>\s?(.*)$/);
    if (quote) {
      closeList();
      out.push(`<blockquote><p>${renderInline(escapeHtml(quote[1]))}</p></blockquote>`);
      continue;
    }

    // 无序列表
    const ul = raw.match(/^\s*[-*+]\s+(.*)$/);
    if (ul) {
      if (listType !== 'ul') {
        closeList();
        listType = 'ul';
        out.push('<ul>');
      }
      out.push(`<li>${renderInline(escapeHtml(ul[1]))}</li>`);
      continue;
    }

    // 有序列表
    const ol = raw.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ol) {
      if (listType !== 'ol') {
        closeList();
        listType = 'ol';
        out.push('<ol>');
      }
      out.push(`<li>${renderInline(escapeHtml(ol[1]))}</li>`);
      continue;
    }

    closeList();

    // 空行产生段落分隔（相邻块自带 margin）
    if (!raw.trim()) continue;
    out.push(`<p>${renderInline(escapeHtml(raw))}</p>`);
  }

  // 流式中途调用时，未闭合代码块也照常展示
  if (inCode) {
    out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  closeList();
  return out.join('');
}
