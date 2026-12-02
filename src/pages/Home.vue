<script setup>
/* 首页。本站不设系统名，首屏不放 wordmark，只说这里能做什么。 */
import { go } from '../router';
import SectionHead from '../components/SectionHead.vue';
import LightButton from '../components/LightButton.vue';

const S = '/assets/shop/shots/';

const venues = [
  {
    key: 'shop',
    to: '/shop',
    shot: S + 'hall-wide.webp',
    kind: '小剧场 · 音乐剧',
    name: '辛吉路的画材店',
    latin: 'The art supply shop',
    desc: '一百零六席环绕中央木台。实景场景已接入，可在厅内任选座位，从该席位的真实视角看向舞台。',
    ready: true,
    tag: '可入席',
  },
  {
    key: 'hall',
    to: '/hall',
    shot: '',
    kind: '大剧场',
    name: '主厅',
    latin: 'Main auditorium',
    desc: '多层观众席与包厢的三维选座。剧目内容尚未接入，目前可体验选座与入席视角。',
    ready: true,
    tag: '可入席',
  },
];

const forms = [
  { name: '戏剧', latin: 'Theatre', to: '/shop', note: '辛吉路的画材店', ready: true },
  { name: '音乐', latin: 'Music', note: '作品库尚未接入', ready: false },
  { name: '舞蹈', latin: 'Dance', note: '作品库尚未接入', ready: false },
  { name: '戏曲', latin: 'Opera', note: '作品库尚未接入', ready: false },
];

const upcoming = [
  { name: '精选展演', desc: '汇集不同门类的作品。展演内容待接入。' },
  { name: 'AI 艺术导赏', desc: '围绕作品背景、人物关系与艺术风格对话。AI 服务尚未连接。' },
  { name: '实时共赏', desc: '多人同场观演。共赏服务尚未连接，当前席位仅保存在本次会话中。' },
];
</script>

<template>
  <div class="grain home">
    <!-- ── 首屏 ───────────────────────────────── -->
    <header class="hero" v-spotlight>
      <div class="wrap hero-in">
        <em class="t-latin over" lang="en" v-reveal>Overture</em>
        <h1 class="t-hero" v-reveal="1">入　席</h1>
        <p class="lede" v-reveal="2">选一个座位，从你自己的视角看这场戏。</p>
        <div class="acts" v-reveal="3">
          <LightButton variant="solid" @click="go('/shop')">
            进入小剧场
            <template #trail>↗</template>
          </LightButton>
          <LightButton @click="go('/hall')">进入大剧场</LightButton>
        </div>
      </div>
      <div class="scroll-cue" aria-hidden="true"><i></i></div>
    </header>

    <!-- ── 两座剧场 ───────────────────────────── -->
    <section class="wrap section">
      <SectionHead title="两座剧场" latin="Two houses" />
      <div class="venues">
        <article
          v-for="(v, i) in venues"
          :key="v.key"
          class="venue"
          :data-shot="!!v.shot"
          v-reveal="i"
        >
          <button class="venue-hit" @click="go(v.to)" :aria-label="v.name + '，进入'">
            <span class="shot">
              <img v-if="v.shot" :src="v.shot" :alt="v.name + ' 厅内实景'" loading="lazy" />
              <span v-else class="shot-blank" aria-hidden="true"></span>
              <span v-if="v.ready" class="tag">{{ v.tag }}</span>
            </span>
            <span class="venue-body">
              <span class="t-label">{{ v.kind }}</span>
              <strong class="t-d2">{{ v.name }}</strong>
              <em class="t-latin" lang="en">{{ v.latin }}</em>
              <span class="t-body desc">{{ v.desc }}</span>
              <span class="more">进入 ↗</span>
            </span>
          </button>
        </article>
      </div>
    </section>

    <!-- ── 艺术门类 ───────────────────────────── -->
    <section class="wrap section">
      <SectionHead title="探索艺术" latin="By form" />
      <ul class="forms" v-reveal.group>
        <li v-for="f in forms" :key="f.name" :data-ready="f.ready">
          <component
            :is="f.ready ? 'button' : 'div'"
            class="form-cell"
            @click="f.ready && go(f.to)"
          >
            <strong class="t-d3">{{ f.name }}</strong>
            <em class="t-latin" lang="en">{{ f.latin }}</em>
            <span class="t-sm note">{{ f.note }}</span>
            <span v-if="!f.ready" class="pending">筹备中</span>
          </component>
        </li>
      </ul>
    </section>

    <!-- ── 筹备中 ─────────────────────────────── -->
    <section class="wrap section">
      <SectionHead title="尚未接入" latin="Not yet connected" />
      <p class="t-sm caveat" v-reveal>
        下列能力还没有接通后端服务，列在这里是为了说明边界，点击不会有内容。
      </p>
      <ul class="pend-list" v-reveal.group>
        <li v-for="u in upcoming" :key="u.name">
          <strong>{{ u.name }}</strong>
          <span class="t-sm">{{ u.desc }}</span>
        </li>
      </ul>
    </section>

    <footer class="wrap foot">
      <hr class="hair" />
      <p class="t-sm">实景场景由 Blender 建模渲染，座席与视角数据从同一份场景导出。</p>
    </footer>
  </div>
</template>

<style scoped>
.home {
  min-height: 100dvh;
  padding-bottom: var(--s9);
}

/* ── 首屏 ─────────────────────────────────── */
.hero {
  position: relative;
  display: grid;
  align-items: center;
  min-height: 100dvh;
  isolation: isolate;
  background:
    radial-gradient(70% 50% at 50% 0%, rgb(230 196 140 / 0.07), transparent 70%),
    radial-gradient(50% 40% at 15% 90%, rgb(53 102 140 / 0.1), transparent 70%);
}

.hero-in {
  text-align: center;
}

.over {
  display: block;
  font-size: clamp(20px, 2.4vw, 34px);
  color: var(--brass-700);
}

h1 {
  margin: var(--s4) 0 var(--s5);
  color: var(--t1);
  text-shadow: 0 0 60px rgb(230 196 140 / 0.18);
}

.lede {
  font-size: clamp(14px, 1.5vw, 17px);
  letter-spacing: 0.14em;
  color: var(--t2);
}

.acts {
  display: flex;
  gap: var(--s3);
  justify-content: center;
  flex-wrap: wrap;
  margin-top: var(--s7);
}

.scroll-cue {
  position: absolute;
  inset: auto 0 36px;
  display: grid;
  place-items: center;
}

.scroll-cue i {
  display: block;
  width: 1px;
  height: 48px;
  background: linear-gradient(var(--brass-700), transparent);
  animation: cue 2.6s var(--e-soft) infinite;
  transform-origin: top;
}

@keyframes cue {
  0%,
  100% {
    transform: scaleY(0.35);
    opacity: 0.4;
  }
  50% {
    transform: scaleY(1);
    opacity: 1;
  }
}

/* ── 剧场卡片 ───────────────────────────────── */
.venues {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: var(--s6);
  margin-top: var(--s7);
}

.venue-hit {
  display: grid;
  width: 100%;
  text-align: left;
  gap: var(--s5);
}

.shot {
  position: relative;
  display: block;
  overflow: hidden;
  border: 1px solid var(--hair);
  background: var(--ink-850);
}

.shot img,
.shot-blank {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  transition:
    transform var(--d4) var(--e-soft),
    filter var(--d3) var(--e-soft);
}

/* 大剧场暂时没有实景图，用一道光代替，不摆占位图糊弄 */
.shot-blank {
  background:
    radial-gradient(60% 70% at 50% 110%, rgb(230 196 140 / 0.16), transparent 70%),
    linear-gradient(160deg, var(--ink-800), var(--ink-950));
}

.venue-hit:hover .shot img,
.venue-hit:focus-visible .shot img {
  transform: scale(1.04);
  filter: brightness(1.1);
}

.tag {
  position: absolute;
  left: 14px;
  top: 14px;
  padding: 5px 11px;
  font-size: var(--fs-label);
  letter-spacing: 0.18em;
  color: #22190f;
  background: var(--brass-400);
}

.venue-body {
  display: grid;
  gap: 8px;
}

.venue-body strong {
  color: var(--t1);
}

.desc {
  margin-top: 6px;
  max-width: 34em;
}

.more {
  margin-top: var(--s3);
  font-size: var(--fs-sm);
  letter-spacing: 0.16em;
  color: var(--brass-400);
  transition: transform var(--d2) var(--e-soft);
}

.venue-hit:hover .more {
  transform: translateX(5px);
}

/* ── 门类 ─────────────────────────────────── */
.forms {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 1px;
  margin: var(--s7) 0 0;
  padding: 0;
  list-style: none;
  background: var(--hair);
  border: 1px solid var(--hair);
}

.form-cell {
  display: grid;
  gap: 6px;
  width: 100%;
  min-height: 160px;
  align-content: center;
  padding: var(--s5);
  text-align: left;
  background: var(--ink-950);
  transition: background-color var(--d2) var(--e-soft);
}

li[data-ready='true'] .form-cell:hover {
  background: var(--ink-850);
}

li[data-ready='false'] .form-cell {
  opacity: 0.5;
}

.note {
  color: var(--t3);
}

.pending {
  justify-self: start;
  margin-top: 6px;
  padding: 3px 9px;
  font-size: var(--fs-label);
  letter-spacing: 0.16em;
  color: var(--t3);
  border: 1px solid var(--hair-strong);
}

/* ── 尚未接入 ───────────────────────────────── */
.caveat {
  margin-top: var(--s5);
  color: var(--t3);
  max-width: 46em;
}

.pend-list {
  display: grid;
  gap: 1px;
  margin: var(--s6) 0 0;
  padding: 0;
  list-style: none;
}

.pend-list li {
  display: grid;
  grid-template-columns: minmax(130px, 170px) 1fr;
  gap: var(--s5);
  padding: var(--s5) 0;
  border-top: 1px solid var(--hair);
}

.pend-list strong {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 17px;
  letter-spacing: 0.1em;
  color: var(--t2);
}

.pend-list span {
  color: var(--t3);
}

.foot {
  padding-top: var(--s7);
}

.foot p {
  margin-top: var(--s5);
  color: var(--t3);
}

@media (max-width: 560px) {
  .pend-list li {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
</style>
