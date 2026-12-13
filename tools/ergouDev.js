import { loadEnv } from 'vite';
import { resolve } from 'node:path';
import { WebSocketServer } from 'ws';
import { Ensemble } from '../cloudflare/ergouRoom.js';

export function installRooms({ httpServer, config }) {
  const env = {
    ...loadEnv(config.mode, resolve(config.root, 'backend'), 'DEEPSEEK_'),
    ...loadEnv(config.mode, config.envDir, 'DEEPSEEK_'),
  };
  const rooms = new Map();
  const server = new WebSocketServer({ noServer: true, maxPayload: 32768 });
  httpServer.on('upgrade', (req, socket, head) => {
    const code = req.url.match(/^\/ws\/ergou\/(\d{6})$/)?.[1];
    if (!code) return;
    server.handleUpgrade(req, socket, head, ws => {
      if (!rooms.has(code)) {
        let timer;
        const peers = new Set();
        const room = new Ensemble({
          env,
          sockets: () => peers,
          save(state, deadline) {
            clearTimeout(timer);
            if (Number.isFinite(deadline)) timer = setTimeout(() => room.tick(), Math.max(0, deadline - Date.now()));
            if (!state && !peers.size) rooms.delete(code);
          },
        });
        rooms.set(code, { room, peers });
      }
      const { room, peers } = rooms.get(code);
      peers.add(ws);
      let attachment = { code };
      ws.serializeAttachment = data => { attachment = data; };
      ws.deserializeAttachment = () => attachment;
      ws.on('message', data => room.message(ws, data.toString()));
      ws.on('error', () => ws.terminate());
      ws.on('close', () => {
        peers.delete(ws);
        room.close(ws);
        if (!peers.size && !room.state) rooms.delete(code);
      });
    });
  });
}
