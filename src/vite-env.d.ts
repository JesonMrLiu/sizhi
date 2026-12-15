/// <reference types="vite/client" />

declare module '*.css' {
  const content: string;
  export default content;
}

/** Vite 的 ?inline 后缀导入：以字符串形式返回 CSS 文本（页内 UI 注入 Shadow DOM 用） */
declare module '*.css?inline' {
  const content: string;
  export default content;
}
