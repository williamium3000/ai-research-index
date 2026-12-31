import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 正文来自模型对外部论文的解读，再加一层 CSP 防注入。开发时 Vite 需要内联脚本，所以只在构建时加。
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

export default defineConfig({
  base: './', // 站内链接都用查询参数，所以放在任何子路径下都能用
  plugins: [
    react(),
    {
      name: 'csp',
      apply: 'build',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }],
    },
  ],
});
