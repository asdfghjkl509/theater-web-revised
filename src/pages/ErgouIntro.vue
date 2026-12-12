<script setup>
import { computed, ref } from 'vue';
import { go } from '../router';
import { chapters, sceneUrl, soundtrack } from '../ergouGuide';
import { synopsis, modules, history, chapters as guide, people, music } from '../ergouIntro.json';

const sections = [guide, history, people, music];
const art = ['ridge', 'letters', 'company', 'chorus', 'late/river-snow'];
const dialog = ref();
const page = ref(null);
const index = ref(0);
const tab = ref(0);
const direction = ref(1);
const facts = ref(false);
const tabs = computed(() => {
  if (page.value === 1) return ['历史时间轴','历史知识','剧目信息','时代背景','史料'];
  if (page.value === 3) return ['唱段赏析','音乐美育知识'];
  return [];
});
const count = computed(() => {
  switch (page.value) {
    case 0: return chapters.length;
    case 1: return [history.timeline.length, history.cards.length, 1, 1, 1][tab.value];
    case 2: return people.items.length;
    case 3: return tab.value ? music.terms.length : music.items.length;
    default: return 1;
  }
});
const profile = computed(() => people.items[index.value]);
// Keep one offstage portrait on either side so both directions animate through wraparound.
const cast = computed(() => [-2, -1, 0, 1, 2].map(offset => ({
  offset,
  id: (index.value + offset + people.items.length) % people.items.length,
})));
const song = computed(() => music.items[index.value]);
const songId = computed(() => song.value?.[0]);
// Keep all eight pages mounted. The nearest side determines the wraparound direction.
function chapterSide(i) {
  const distance = (i - index.value + chapters.length) % chapters.length;
  return distance > chapters.length / 2 ? -1 : Math.sign(distance);
}
const event = computed(() => history.timeline[index.value]);
const story = computed(() => history.cards[index.value]);
function pauseTrack() {
  dialog.value.querySelector("audio")?.pause();
}
function closeGuide() {
  pauseTrack();
  if (reduced.matches) return dialog.value.close();
  const panel = dialog.value;
  panel.animate([{opacity:1},{opacity:0,transform:"scale(.975)"}], {duration:150,easing:"ease-in"})
    .finished.then(() => panel.close());
}
function changeTab(i) {
  pauseTrack();
  tab.value = i;
  index.value = 0;
  facts.value = false;
  dialog.value.scrollTop = 0;
}
function turn(delta) {
  if (count.value <= 1 || !delta) return;
  pauseTrack();
  direction.value = Math.sign(delta);
  index.value = (index.value + delta + count.value) % count.value;
  facts.value = false;
  dialog.value.scrollTop = 0;
}
function keyTurn(e) {
  if (e.target.closest('audio') || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  turn(e.key === 'ArrowRight' ? 1 : -1);
}
let origin;
function touchStart(e) {
  origin = e.target.closest('audio') ? null : e.touches[0];
}
function touchEnd(e) {
  if (!origin) return;
  const dx = e.changedTouches[0].clientX - origin.clientX;
  const dy = e.changedTouches[0].clientY - origin.clientY;
  if (Math.abs(dx) > Math.max(45, Math.abs(dy)*1.5)) turn(dx < 0 ? 1 : -1);
  origin = null;
}
const recordings = {
  M1:'bugle', M2:'smoke', M4:'rifle', M5:'storm', M6:'blackSnow', M7:'seumnida',
  M8:'contest', M9:'lettersHome', M10:'finding', M12:'river', M13:'iceSnow',
  M14:'rest', M15:'battle', M16:'reprise',
};
const track = computed(() => soundtrack[recordings[songId.value]]);
// Twelve scenes share one 3 × 4 illustration sheet.
function scenePosition(i) {
  return { backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 100 / 3 + '%' };
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function illuminate(event) {
  if (reduced.matches || event.pointerType !== 'mouse') return;
  const button = event.currentTarget;
  const rect = button.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  button.style.setProperty('--spot', x * 100 + '% ' + y * 100 + '%');
  button.style.setProperty('--tilt', 'rotateX(' + (0.5-y)*7 + 'deg) rotateY(' + (x-0.5)*9 + 'deg)');
}
function ripple(event) {
  const button = event.target.closest('button:enabled');
  if (!button || reduced.matches || event.button !== 0) return;
  const rect = button.getBoundingClientRect();
  const wave = document.createElement('i');
  wave.className = 'wave';
  wave.style.left = event.clientX - rect.left + 'px';
  wave.style.top = event.clientY - rect.top + 'px';
  button.append(wave);
  wave.animate([{transform:'scale(0)',opacity:0.5},{transform:'scale(1)',opacity:0}], {duration:480,easing:'ease-out'})
    .finished.then(() => wave.remove());
}
function open(index) {
  page.value = index;
  changeTab(0);
  if (index === 3) turn(1); // Start on the first playable recording.
  dialog.value.showModal();
  dialog.value.scrollTop = 0;
}
function start(i) {
  dialog.value.close();
  go('/finding-li-ergou/' + (i + 1));
}

// Shared cut lines on each original portrait sheet, in a 740-unit coordinate space.
const edges = [
  [[[0,0],[0,360]],[[143,0],[143,360]],[[279,0],[279,360]],
    [[460,0],[460,95],[434,155],[434,360]],[[551,0],[546,77],[559,121],[556,360]],[[740,0],[740,360]]],
  [[[0,0],[0,352]],[[145,0],[141,88],[128,122],[128,352]],
    [[252,0],[252,120],[250,142],[262,174],[251,195],[251,233],[251,352]],
    [[404,0],[402,89],[380,131],[383,352]],[[520,0],[520,352]],
    [[653,0],[652,107],[623,159],[623,352]],[[740,0],[740,352]]],
];
const portraits = people.items.map((_, i) => {
  const sheet = i < 5 ? 0 : 1;
  const j = sheet ? i - 5 : i;
  const points = [...edges[sheet][j], ...edges[sheet][j+1].slice().reverse()];
  const xs = points.map(([x]) => x);
  const center = (Math.min(...xs) + Math.max(...xs)) / 2;
  return {
    src: '/assets/ergou/cast-' + sheet + '.png',
    style: {
      left: (50 - center / 2) + '%',
      clipPath: 'polygon(' + points.map(([x,y]) => x/7.4 + '% ' + y/4.165 + '%').join(',') + ')',
    },
  };
});
</script>

<template>
  <section class="intro" @pointerdown="ripple">
    <header>
      <a class="brand" href="#/" @click.prevent="go('/')">山河有声</a>
      <nav aria-label="导赏导航">
        <span>首页</span>
        <button v-for="([name], i) in modules" :key="name" :disabled="i===4" @click="open(i)">{{ name }}</button>
      </nav>
      <button class="back" @click="go('/')">← 返回剧场</button>
    </header>
    <div class="hero">
      <div class="copy">
        <h1><img src="/assets/ergou/title.png" alt="寻找李二狗"></h1>
        <div class="subtitle">一场跨越七十余年的寻找，一段不应被遗忘的青春。</div>
        <p class="tags"><span>抗美援朝题材</span><span>青春群像</span><span>家国情怀</span><span>跨时空叙事</span></p>
        <p>{{ synopsis[0] }} <button class="more" @click="open(-1)">展开简介 ﹀</button></p>
        <div class="actions">
          <button class="primary" @click="start(0)">开启回忆之旅 <span aria-hidden="true">→</span></button>
          <button disabled title="暂未接入">进入多人共赏剧场</button>
        </div>
      </div>
    </div>
    <div class="tiles">
      <button v-for="([name, subtitle, action], i) in modules" :key="name" :disabled="!action"
        @pointermove="illuminate" :aria-label="[name,subtitle,action].join(' ')" @click="open(i)">
        <img :src="sceneUrl(art[i])" alt="">
        <strong>{{ name }}</strong><small>{{ action ? '→' : '暂未接入' }}</small>
        <span v-if="action">{{ subtitle }} <b>{{ action }} →</b></span>
      </button>
    </div>

    <dialog ref="dialog" @keydown="keyTurn" aria-labelledby="intro-heading" @close="page=null" @click.self="closeGuide" @cancel.prevent="closeGuide">
      <div v-if="page!==null" class="sheet">
        <div class="bar"><strong>{{ modules[page]?.[0] || '剧目简介' }}</strong><button class="close" @click="closeGuide">合上 <span>×</span></button></div>
        <article>
          <h2 id="intro-heading">{{ sections[page]?.title || '寻找李二狗' }}</h2>
          <details v-if="sections[page] && page!==1" class="intro-note"><summary>导读</summary>{{ sections[page].intro }}<p v-if="page===3">{{ music.end.join('') }}</p></details>
          <template v-if="page===-1">
            <p v-for="line in synopsis" :key="line">{{ line }}</p>
            <button class="primary" @click="start(0)">开启回忆之旅 <span aria-hidden="true">→</span></button>
          </template>
          <div class="tabs" v-if="tabs.length">
            <button v-for="(name,i) in tabs" :key="name" :aria-pressed="tab===i" @click="changeTab(i)">{{ name }}</button>
          </div>
          <div class="deck" v-if="page>=0" @touchstart.passive="touchStart" @touchend="touchEnd">
            <button v-if="count>1" class="arrow prev" aria-label="上一页" @click="turn(-1)">‹</button>
            <div v-if="page===0" class="slide chapters">
              <section v-for="(chapter,i) in chapters" :key="chapter.title" class="chapter-card"
                :style="{ '--side': chapterSide(i) }" :inert="i!==index">
                <img class="preview" :src="'/assets/ergou/previews/'+(i+1)+'.jpg'"
                  :alt="chapter.title+'开场预览'" :fetchpriority="i===0 ? 'high' : 'auto'">
                <div class="chapter-title">
                  <h3>第{{ chapter.numeral }}章 · {{ chapter.title }}</h3>
                  <button class="primary" @click="start(i)">进入本章 →</button>
                </div>
                <p v-for="line in guide.items[i]" :key="line">{{ line }}</p>
              </section>
            </div>
            <div v-else class="slide" :key="page === 2 ? 'cast' : [page,tab,index].join('-')" :style="{ '--from': direction * 28 + 'px' }">
              <template v-if="page===1">
                <template v-if="tab<2">
                  <div class="print" :style="scenePosition(tab===0 ? index : story[2])"><small>AI 情景插画</small></div>
                  <div v-if="tab===0" class="dates">
                    <button v-for="([date],i) in history.timeline" :key="date" :aria-label="date" :aria-pressed="i===index" @click="turn(i-index)">{{ date.replace('年','.').replace('月','.').replace('日','') }}</button>
                  </div>
                  <h3>{{ tab===0 ? event[0]+' · '+event[1] : story[0] }}</h3>
                  <p>{{ tab===0 ? event[2] : story[1] }}</p>
                </template>
                <template v-else-if="tab===2">
                  <dl v-for="[key,val] in history.facts" :key="key"><dt>{{ key }}</dt><dd>{{ val }}</dd></dl>
                  <p>{{ history.summary }}</p>
                </template>
                <template v-else-if="tab===3">
                  <p>{{ history.intro }}</p>
                  <p v-for="line in history.events" :key="line">{{ line }}</p>
                  <small>{{ history.end }}</small>
                </template>
                <div v-else class="sources">
                  <a v-for="[title,url] in history.sources" :key="url" :href="url" target="_blank" rel="noopener noreferrer">{{ title }} ↗</a>
                </div>
              </template>
              <div v-if="page===2" class="dossier">
                <div class="cast">
                  <button v-for="{ id, offset } in cast" :key="id" :style="{ '--slot': offset }"
                      :inert="Math.abs(offset)>1" :aria-pressed="offset===0" @click="turn(offset)">
                    <span class="portrait"><img v-bind="portraits[id]" alt=""></span>
                    {{ people.items[id].name.split('（')[0] }}
                  </button>
                </div>
                <div class="profile" :key="index">
                  <div class="chapter-title">
                    <h3>{{ profile.name }}</h3>
                    <button v-if="profile.facts.length" class="switch" @click="facts=!facts">{{ facts ? '人物介绍' : '档案信息' }} ⇄</button>
                  </div>
                  <div class="role-tags">
                    <span v-for="tag in profile.tags" :key="tag">{{ tag }}</span>
                  </div>
                  <div :key="String(facts)" class="bio">
                    <template v-if="facts">
                      <dl v-for="[key,val] in profile.facts" :key="key"><dt>{{ key }}</dt><dd>{{ val }}</dd></dl>
                    </template>
                    <template v-else><p v-for="line in profile.bio" :key="line">{{ line }}</p></template>
                  </div>
                </div>
              </div>
              <template v-if="page===3">
                <template v-if="!tab">
                  <div class="song">
                    <div>
                      <small>{{ songId }} · {{ song[3] }}</small>
                      <h3>{{ song[1] }}</h3>
                      <p>{{ song[2] }}</p>
                      <audio v-if="track" controls preload="metadata" :src="track.url" :aria-label="song[1]"></audio>
                      <small v-else>暂无音频</small>
                    </div>
                    <div v-if="music.notes[songId]">
                      <h4>{{ music.notes[songId][0] }}</h4>
                      <p v-for="line in music.notes[songId].slice(1)" :key="line">{{ line }}</p>
                    </div>
                    <div v-else>
                      <h4>聆听提示</h4>
                      <p>{{ music.prompts[songId] }}</p>
                    </div>
                  </div>
                </template>
                <div v-else class="term">
                  <small>♫</small>
                  <h3>{{ music.terms[index][0] }}</h3>
                  <p>{{ music.terms[index][1] }}</p>
                </div>
              </template>
            </div>
            <button v-if="count>1" class="arrow next" aria-label="下一页" @click="turn(1)">›</button>
            <div class="counter" v-if="count>1" aria-live="polite">{{ String(index+1).padStart(2,'0') }}　/　{{ count }}</div>
          </div>
        </article>
      </div>
    </dialog>
  </section>
</template>

<style scoped src="./ergou-intro.css"></style>

