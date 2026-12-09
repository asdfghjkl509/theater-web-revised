# 剧场网页

简体中文 · [English](README.en.md)

## 大剧场

![大剧场落座视角与舞台雪景](docs/media/grand-theater.webp)

### 选座演示

从玻璃座位图选定席位，确认后进入座位视角观看舞台雪景。

![大剧场选座与入座动画](docs/media/grand-seat-demo.gif)

## 小剧场

![小剧场落座视角与舞台布景](docs/media/small-theater.webp)

### 选座演示

在平面图点选座位，再进入对应的三维观演视角。

![小剧场选座与入座动画](docs/media/small-seat-demo.gif)

## 多人实时 AI 导赏

落座后可创建或加入共赏房间，也可从 `/#/watch` 直接进入。WebSocket 同步作品、进度、艺术节点和聊天，3D 视角跟随各自选座。导赏支持 AI 解读、同类推荐和纠错，房间成员可独立开关弹幕。

共赏需要同时运行 Vite 和 FastAPI。安装后端依赖、配置 DeepSeek 和部署反向代理的步骤见[共赏运行说明](backend/README.md)。

## Cloudflare Workers 上线

公网版本使用 Workers 静态资源和 SQLite Durable Objects。房间与 WebSocket 在云端运行，本地开发仍可使用 FastAPI。见[部署说明](cloudflare/README.md)。

## 本地运行

在项目目录运行 npm run dev。生产构建使用 npm run build，预览使用 npm run preview。

- 首页 #/，小剧场内容与选座 #/shop，大剧场 #/hall。
- 小剧场三维厅 #/shop/hall，可分享的落座视角 #/shop/seat/A-1-1。
- 小剧场平面图与三维厅共用 106 席的数据。使用 tools/export_shop.py 可从 Tripo 材质细化版 Blender 场景重新导出。程序化墙面底色在导出时烘为贴图，输出路径相对于本项目。
