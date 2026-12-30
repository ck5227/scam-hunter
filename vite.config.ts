import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// 分享網址時的標題與說明也是玩家看得到的文字，從 content/ 讀進 index.html。
const app = (lang: string): Record<string, string> => JSON.parse(readFileSync(`content/ui/${lang}.json`, 'utf8')).app;
const share = (html: string): string => {
  const zh = app('zh-TW');
  return html.replaceAll('%SHARE_TITLE%', `${zh.title} ${app('en').title}`).replaceAll('%SHARE_TEXT%', zh.share);
};

// 相對路徑：GitHub Pages 的子路徑下也能直接運作。
export default defineConfig({
  base: './',
  plugins: [{ name: 'share-meta', transformIndexHtml: { order: 'pre', handler: share } }],
  build: { target: 'es2020' },
  server: { port: 5173 },
});
