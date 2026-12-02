# 前端设计契约

> 本站不设系统名。界面上不要出现任何自拟的产品名、品牌名或 slogan。
> 顶栏只放一个极简标记 + 面包屑（如「剧场 / 小剧场 / 辛吉路的画材店」）。
> 「辛吉路的画材店」是剧目名，属于项目既有内容，可以也应该出现。

这份文件是整站视觉与动效的唯一依据。实现页面前先读完，不要另起一套审美。
Token 定义在 `src/styles/tokens.css`，基础层在 `src/styles/base.css`，动效在 `src/styles/motion.css`。
**不要在页面里硬编码颜色、字号、缓动曲线、时长——一律用 token。**

---

## 一、概念

**拾光**：一座开演前的剧场。页面底色是暗的，内容不是「显示出来」，而是**被光找到**。
每一次交互都是一次布光事件：悬停是光打上来，选中是光收拢，进入是追光跟随。

全站分两种「语域」，互为对照，切换本身就是设计的高潮：

| 语域 | 用在哪 | 性格 |
|---|---|---|
| **幕 Curtain** | 全局外壳、首页、大剧场、所有三维厅内 | 冷墨黑、铜光、舞台冷蓝。开阔、电影感、衬线、宽字距 |
| **灯下 Lamplight** | 小剧场「辛吉路的画材店」内容页 | 暖褐近黑、铜光、百叶蓝、银杏金。亲密、手作感 |

**为什么灯下也是深色**：`title.png` 是米色笔刷字透明底，三张人像画在米黄纸上——
素材本身就是冲着深底做的，放到浅色纸面上标题会直接消失。
所以「纸」的质感由画作提供，不靠页面底色；页面是「夜里亮着灯的店内」。
真正的浅色纸只出现在小块卡片、标签、票面上（`.paper-chip`）。

从冷墨走进暖灯，是整站最值得做的一次转场。

---

## 二、色彩

颜色全部来自 Blender 实景：暖木与铜灯、冷蓝窗与蓝色追光、近黑顶棚、米白纸墙。
不要引入这套之外的色相。

### 幕语域
```
--ink-950 #07080A   页面底
--ink-900 #0C0E11   区块底
--ink-850 #11151A   卡片底
--ink-800 #171C22   抬起面
--ink-700 #222932   强描边
--ink-600 #2F3842   分隔

--brass-300 #F2DCB3  高光
--brass-400 #E6C48C  主色（CTA、强调、选中）
--brass-500 #CFA45E
--brass-700 #8A6632  弱化铜（英文副标）
--ember-400 #FFA868  暖灯晕（只用于辉光，不用于文字）

--glass-300 #9CC4DF
--glass-400 #6CA2C6  冷对位（次要状态、信息）
--glass-600 #35668C
--glass-900 #16293A

--t1 #F4EADB  正文
--t2 #BFB3A1  次要
--t3 #8A8273  三级 / 占位
```

### 纸语域
```
--paper-50  #FBF4E8
--paper-100 #F3E7D3  页面底
--paper-200 #E6D5BB
--paper-400 #C4AE8C  描边
--paper-ink #2B2A28  纸上正文
--shutter   #5B8AA6  百叶蓝
--ginkgo    #E8B94A  银杏金
--seal      #B5443A  印章红 —— 全站至多一处，别滥用
```

### 分区色（A/B/C 三区座位，两种语域通用）
```
--zone-a #D8A08E   A 区（内侧折角，浅米织物）
--zone-b #D9B778   B 区（左侧分级看台）
--zone-c #7FA8A4   C 区（右侧分级看台）
```

---

## 三、字体

```
--font-display: "Source Han Serif SC","Noto Serif SC","STSong","Songti SC",SimSun,serif
--font-latin:   Georgia,"Times New Roman",serif        /* 只用斜体做副标 */
--font-ui:      "PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif
--font-num:     Georgia,"SF Mono",ui-monospace,monospace  /* 座号、排号、统计数字 */
```

不加载任何网络字体。全部系统字体兜底。

### 字阶
| token | 值 | 字距 | 用途 |
|---|---|---|---|
| `--fs-hero` | clamp(56px,9vw,148px) | .06em | 首屏主标 |
| `--fs-d1` | clamp(34px,4.4vw,68px) | .10em | 页面主标 |
| `--fs-d2` | clamp(26px,2.8vw,42px) | .12em | 区块标题 |
| `--fs-d3` | clamp(20px,2vw,28px) | .14em | 卡片标题 |
| `--fs-body` | 15px / 1.95 | 0 | 正文（中文行高务必 ≥1.9） |
| `--fs-sm` | 13px / 1.85 | .02em | 次要说明 |
| `--fs-label` | 11px / 1.6 | .22em | 微标签（铜色、常配 hairline） |

### 标题范式（全站统一，这是识别度所在）
中文主标 + 下方一行 **Georgia 斜体英文**，铜 700 色，永远成对出现：

```html
<h2 class="sec-title">选择席位<em>Seating plan</em></h2>
```

---

## 四、版式

- 8px 栅格。区块纵向留白 `clamp(48px,9vh,128px)`。
- 内容最大宽 1280px，首屏可通栏。
- **发丝线是主要分隔手段**：`1px solid rgb(255 255 255 / .09)`，不要用大块色卡分区。
- 大号衬线数字作为视觉锚点（座号 / 排号 / 席位数），用 `--font-num`。
- 非对称分栏优于居中对称。小剧场座位图页沿用「左幕布 34% / 右座位图」的分栏直觉，但把幕布换成实景渲染。

### 质感
两种语域各有一层极轻的颗粒，用内联 SVG `feTurbulence` 做 data URI，**不使用图片**：
- 幕语域：film grain，`opacity .035`，`mix-blend-mode: overlay`
- 纸语域：paper grain，`opacity .06`，`mix-blend-mode: multiply`

---

## 五、动效

这是本次改版的重点。**流畅 = 一致的缓动 + 克制的时长 + 永不阻塞交互。**

### 缓动与时长
```
--e-out   cubic-bezier(.16,1,.3,1)     入场
--e-io    cubic-bezier(.65,0,.35,1)    转场
--e-soft  cubic-bezier(.33,1,.68,1)    悬停
--e-pop   cubic-bezier(.34,1.4,.64,1)  徽标 / 小弹跳

--d1 .18s   --d2 .32s   --d3 .56s   --d4 .9s   --d-curtain 1.15s
```

只允许动 `transform` / `opacity` / `filter` / 自定义属性。**禁止动 `width`/`height`/`top`/`left`/`margin`。**

### 八个签名动效

1. **落光 Lightfall**（入场）— `opacity 0→1`、`translateY(18px)→0`、`blur(10px)→0`，按 `--i` 错开 60ms。所有区块入场一律用它。
2. **追光 Spotlight** — 首屏跟随指针的径向渐变，铜色 10–14%，`--mx/--my` 由 rAF 节流写入。
3. **幕布擦除 Curtain wipe** — 路由切换时一道铜色光带下扫 + 暗幕，1.15s，中点换内容。
4. **磁吸 CTA** — 主按钮向指针方向位移最多 5px，外加缩放进入的铜色辉光环。
5. **票根 Ticket stub** — 选中席位后底部常驻票根条，撕口用 radial-gradient 做齿孔；换座时 FLIP 过渡。
6. **座位点亮 Seat ignite** — 悬停座位发光并升起一道细光锥；选中后全图压暗、只留选中席位。
7. **入席推镜 Dolly-in** — 场灯降到 35%，相机沿 Catmull-Rom 曲线 2.4s 推到视点，看向目标缓动，暗角先收后开，舞台光升起。
8. **银杏飘落 Ginkgo drift** — 仅纸语域，3–5 片慢速落叶，纯 CSS。

### 无障碍
全部动效必须在 `@media (prefers-reduced-motion: reduce)` 下降级为瞬时切换；三维推镜缩到 0.15s。
焦点环统一 `outline: 2px solid var(--brass-400); outline-offset: 3px`，不得移除。

---

## 六、组件契约

| 组件 | 文件 | 职责 |
|---|---|---|
| `AppRail` | `components/AppRail.vue` | 顶部导航：极简标记 + 面包屑 + 右侧操作。**不放系统名**。64px，滚动后缩到 52px 并加底纹模糊 |
| `TicketBar` | `components/TicketBar.vue` | 底部票根条，仅在已选座时出现 |
| `SectionHead` | `components/SectionHead.vue` | 中文标题 + Georgia 斜体英文 + 发丝线 |
| `LightButton` | `components/LightButton.vue` | `variant="solid|ghost"`，含磁吸与辉光 |
| `Reveal` | `directives/reveal.js` | `v-reveal` 指令，IntersectionObserver 驱动落光 |
| `CurtainWipe` | `components/CurtainWipe.vue` | 路由转场遮罩 |
| `SeatPlan` | `components/SeatPlan.vue` | 二维座位图，数据来自 `seats.json` |
| `HallCanvas` | `components/HallCanvas.vue` | three.js 宿主：加载态、错误态、画质开关 |

---

## 七、路由

无 vue-router 依赖，用 `src/router.js` 里的 hash 路由（约 40 行）。

```
#/                  首页 · 序曲
#/hall              大剧场 · 入席
#/shop              小剧场 · 辛吉路的画材店（剧目 / 卡司 / 座位图）
#/shop/hall         小剧场 · 厅内选座（三维）
#/shop/seat/:id     小剧场 · 落座视角（可分享链接）
```

席位视角要能被 URL 直达——这是这次交互设计的一个要点。

---

## 八、文案诚实性（硬性要求）

现有文案明确标注了未接入的能力（「AI 服务尚未连接」「音乐作品库尚未接入」「多人共赏服务尚未连接」）。
**改版必须保留这种诚实**。不要把未实现的功能写成可用，不要删掉这些说明。视觉上可以处理得好看——例如标注为「筹备中」的弱化态——但不能让用户以为点进去有东西。
