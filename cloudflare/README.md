# Cloudflare Workers 部署

```sh
npm ci
npm run build -- --emptyOutDir
npx wrangler login
npx wrangler deploy
npx wrangler secret put DEEPSEEK_API_KEY
```

自定义域名在 `wrangler.jsonc` 中配置。首次开通时，根域名需留给 Worker 创建 DNS 记录。已有 Tunnel 的域名应先移开占用同名的记录。

静态资源通过 Workers Assets 提供。SQLite Durable Objects 按房间维护状态，并处理 WebSocket 聊天、同步和重连。导赏由 Worker 调用 DeepSeek，工作区中的 `backend/.env` 用于本地 FastAPI，云端密钥由 Wrangler 管理。进入房间后才能调用云端导赏，模型调用设有全局和按 IP 的上限。DeepSeek 按自己的账户用量计费。

部署后使用两个独立浏览器确认建房入房、节点同步和聊天弹幕，再点击 AI 解读确认生成结果。云端发布版使用剧场 3D 场景与章节时间轴，画面解读等待剧照。