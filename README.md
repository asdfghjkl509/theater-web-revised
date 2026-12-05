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

## 本地运行

在项目目录运行 npm run dev。生产构建使用 npm run build，预览使用 npm run preview。

- 首页 #/，小剧场内容与选座 #/shop，大剧场 #/hall。
- 小剧场三维厅 #/shop/hall，可分享的落座视角 #/shop/seat/A-1-1。
- 小剧场平面图与三维厅共用 106 席的数据。使用 tools/export_shop.py 可从 Tripo 材质细化版 Blender 场景重新导出。程序化墙面底色在导出时烘为贴图，输出路径相对于本项目。
