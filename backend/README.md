# 多人实时 AI 导赏

在项目根目录启动 FastAPI 和 Vite，各使用一个终端。

终端 | 命令
--- | ---
后端 | `python -m pip install -r backend/requirements.txt` 后运行 `python -m uvicorn backend.main:app --host 127.0.0.1 --port 8010 --ws-max-size 4096`
前端 | `npm run dev`，打开 Vite 地址并进入 `/#/watch`

在 `backend/.env` 设置 `DEEPSEEK_API_KEY`。该文件仅在本地保存，已被 Git 忽略。未配置密钥时显示项目整理的导赏资料。默认使用 `deepseek-v4-flash`，文字模型可通过 `DEEPSEEK_MODEL` 修改。画面解读待剧照加入作品目录后启用。共赏和故事梗概共用 src 下的章节 JSON。

用两个独立浏览器窗口测试时，先创建房间，再用另一窗口输入房间号。双设备访问可将 Vite 启动命令改为 `npm run dev -- --host 0.0.0.0`，再用主机局域网地址访问。上线需要在同源 HTTPS 服务上将 `/api` 和支持升级的 `/ws` 反代至单进程 FastAPI。房间驻留内存，服务重启后失效。

大、小剧场共赏区使用可拖动的三维模型，进度条用于房间内同步章节。
