import { defineConfig } from 'vite';
import { installRooms } from './tools/ergouDev.js';
import vue from '@vitejs/plugin-vue';

const proxy = {
  '/api': {
    target: 'http://127.0.0.1:8010',
    configure(server) {
      server.on('error', (error, _request, response) => {
        if (error.code !== 'ECONNREFUSED' || response.headersSent || response.writableEnded) return;
        response.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify({ detail: '本地共赏后端未启动。请运行 npm run dev:rooms 后重试。' }));
      });
    },
  },
  '/ws/rooms': { target: 'ws://127.0.0.1:8010', ws: true },
};

export default defineConfig({
  server: { proxy },
  preview: { proxy },
  plugins: [vue(), { name: 'ergou-rooms', configureServer: installRooms, configurePreviewServer: installRooms }],
  optimizeDeps: {
    // three 必须排除预打包：DRACOLoader 用 `new URL('../libs/draco/…', import.meta.url)`
    // 定位解码器，一旦被预打包进 node_modules/.vite/deps/，这个相对路径就会解析到
    // 不存在的位置，被 dev 服务器的 SPA 回退成 index.html，解码器 eval 时报
    // "Unexpected token '<'"。排除后按源码路径解析，dev 与构建行为一致。
    exclude: ['three'],
  },
});
