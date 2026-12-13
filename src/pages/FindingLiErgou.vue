<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue';
import { go, route, backTo } from '../router';
import ErgouClues from '../components/ErgouClues.vue';
import ErgouStage from '../components/ErgouStage.vue';
import ErgouLate from '../components/ErgouLate.vue';
import GuideAudio from '../components/GuideAudio.vue';
import { beats, chapters, clues, letters, people, sceneUrl, soundtrack } from '../ergouGuide';
import './finding-li-ergou.css';
import './ergou-book.css';
import './ergou-mobile.css';

const mediaMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = ref(!mediaMotion.matches);
const chapterIndex = ref(route.value.params.chapter ?? 0);
const beatIndex = ref(chapters[chapterIndex.value].first);
const completed = ref([]);
const finished = ref(false);
const lateReady = ref(false);
const letter = ref('');
const locked = ref(false);
let dissolve;
const stageKey = ref(0);
const feedback = ref('');
const heading = ref();
const memoir = ref();
const book = ref();
const sound = ref(false);
const selectedTrack = ref(null);
const rhythmRound = ref(0);
const rhythmPosition = ref(0);
const patterns = [[0], [1, 0], [2, 0, 1]];
const roundNames = ['模仿', '回应', '合唱'];
const state = reactive({
  lit: true, inspect: false, clues: [], person: '', foundGrandpa: false,
  split: 0, active: null, tried: [], breath: 0, wrong: null, rhythmMode: 'ready', selected: null, matched: [],
});
const chapter = computed(() => chapters[chapterIndex.value]);
const trackId = computed(() => chapter.value.tracks.includes(selectedTrack.value) ? selectedTrack.value : chapter.value.tracks[0]);
const beat = computed(() => beats[beatIndex.value]);
const lateChapter = computed(() => chapterIndex.value >= 4);
const count = computed(() => chapter.value.last - chapter.value.first + 1);
const nextEnabled = computed(() => {
  switch (beat.value.kind) {
    case 'dust': return state.clues.length === clues.length;
    case 'portraits': return state.foundGrandpa;
    case 'village': return state.split >= 85;
    case 'language': return state.tried.length >= 2;
    case 'rhythm': return state.rhythmMode === 'done';
    case 'letters': return state.matched.length === letters.length;
    case 'suspect': return !!state.person;
    case 'pieces': case 'merge': case 'farewell': case 'viewpoints': case 'answer': case 'roll': case 'reply': return lateReady.value;
    case 'last-page': return lateReady.value;
    default: return true;
  }
});


const rhythmTimers = new Set();
let audio;
let wrongTimer;
function delay(pool, fn, ms) {
  const id = setTimeout(() => { pool.delete(id); fn(); }, ms);
  pool.add(id);
}
function cancel(pool) {
  pool.forEach(clearTimeout);
  pool.clear();
}
function focusHeading() {
  nextTick(() => heading.value?.focus({ preventScroll: true }));
}
function showStage() {
  const top = book.value.getBoundingClientRect().top;
  if (top < 0) window.scrollTo({ top: window.scrollY + top, behavior: 'instant' });
}

function resetBeat() {
  cancel(rhythmTimers);
  clearTimeout(wrongTimer);
  feedback.value = '';
  lateReady.value = beat.value.kind === 'last-page';
  Object.assign(state, {
    inspect: false, person: '', split: 0, active: null, tried: [],
    wrong: null, rhythmMode: 'ready', selected: null,
  });
  rhythmRound.value = 0;
  rhythmPosition.value = 0;
  if (beat.value.kind === 'cover') {
    state.clues = [];
    state.lit = true;
  }
  if (beat.value.kind === 'portraits') state.foundGrandpa = false;
  if (beat.value.kind === 'letters') {
    state.matched = [];
    state.lit = true;
  }
}

// Capture both complete compositions, including subtitles and touch controls.
// Keeping one live stage also preserves the portrait layout throughout the dissolve.
async function transition(change) {
  if (locked.value) return;
  showStage();
  locked.value = true;
  const update = async () => {
    stageKey.value++;
    change();
    await nextTick();
  };
  try {
    if (motion.value && document.startViewTransition) {
      dissolve = document.startViewTransition(update);
      await dissolve.finished;
    } else {
      await update();
      if (motion.value && book.value?.animate) {
        const fade = book.value.animate([{ opacity: .55 }, { opacity: 1 }],
          { duration: 420, easing: 'ease-out' });
        dissolve = { skipTransition: () => fade.finish() };
        await fade.finished;
      }
    }
  } finally {
    dissolve = null;
    locked.value = false;
    focusHeading();
  }
}

function toggleMotion() {
  motion.value = !motion.value;
  if (!motion.value) dissolve?.skipTransition();
}

function next() {
  if (locked.value || finished.value) return;
  const pageEnd = beatIndex.value === chapter.value.last;
  transition(() => {
    if (pageEnd && !completed.value.includes(chapterIndex.value)) completed.value.push(chapterIndex.value);
    if (beat.value.kind === 'reply') {
      finished.value = true;
      beatIndex.value++;
      return;
    }
    beatIndex.value++;
    if (pageEnd) chapterIndex.value++;
    resetBeat();
  });
}

function openChapter(index) {
  if (index === chapterIndex.value && beatIndex.value === chapter.value.first && !finished.value) return;
  transition(() => {
    finished.value = false;
    chapterIndex.value = index;
    beatIndex.value = chapters[index].first;
    resetBeat();
  });
}

function revisit(previous) {
  if (locked.value) return;
  const target = finished.value ? chapter.value.last : Math.max(0, beatIndex.value - Number(previous));
  const section = chapters.findIndex(item => target >= item.first && target <= item.last);
  transition(() => {
    finished.value = false;
    chapterIndex.value = section;
    beatIndex.value = target;
    if (beat.value.kind === 'dust') state.clues = [];
    if (beat.value.kind === 'reply') letter.value = '';
    resetBeat();
  });
}

function restart() {
  completed.value = [];
  letter.value = '';
  openChapter(0);
}

function saveLetter() {
  const file = new Blob([letter.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = '来自未来的回信.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function reveal(index) {
  if (locked.value || state.clues.includes(index)) return;
  state.clues.push(index);
}
function revealNext() {
  const index = clues.findIndex((_, index) => !state.clues.includes(index));
  if (index >= 0) reveal(index);
}
function choosePerson(name) {
  if (locked.value) return;
  state.person = name;
  if (beat.value.kind === 'suspect') return;
  if (name === '常志胜') state.foundGrandpa = true;
  feedback.value = people.find(person => person.name === name).note;
}
function rememberSplit(value) {
  state.split = value;
}

function toggleSound() {
  if (sound.value) {
    sound.value = false;
    return;
  }
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  sound.value = true;
  audio.resume().catch(() => { sound.value = false; });
}
function tapTone(index) {
  if (!sound.value || audio?.state !== 'running') return;
  const start = audio.currentTime;
  const tone = audio.createOscillator();
  const level = audio.createGain();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime([280, 350, 420][index], start);
  level.gain.setValueAtTime(.001, start);
  level.gain.exponentialRampToValueAtTime(.075, start + .012);
  level.gain.exponentialRampToValueAtTime(.001, start + .17);
  tone.connect(level).connect(audio.destination);
  tone.start(start);
  tone.stop(start + .18);
}
function wrong(target) {
  clearTimeout(wrongTimer);
  state.wrong = target;
  wrongTimer = setTimeout(() => { state.wrong = null; }, 500);
}
function playCall() {
  if (locked.value || state.rhythmMode === 'lead' || state.rhythmMode === 'done') return;
  cancel(rhythmTimers);
  state.active = null;
  state.rhythmMode = 'lead';
  rhythmPosition.value = 0;
  feedback.value = '听领唱，看人物依次亮起。';
  const pattern = patterns[rhythmRound.value];
  pattern.forEach((index, step) => {
    delay(rhythmTimers, () => { state.active = index; tapTone(index); }, 180 + step * 650);
    delay(rhythmTimers, () => { state.active = null; }, 630 + step * 650);
  });
  delay(rhythmTimers, () => {
    state.rhythmMode = 'reply';
    feedback.value = '轮到你。照刚才的顺序点按人物。';
  }, 180 + pattern.length * 650);
}

function echo(index) {
  if (locked.value) return;
  if (beat.value.kind === 'language') {
    state.active = index;
    state.breath++;
    tapTone(index);
    if (!state.tried.includes(index)) state.tried.push(index);
    feedback.value = ['大个比了个鱼尾巴，还是没人听明白。', '小四川把一个音拐了三个弯，围着火的人都笑了。', '秀儿接了最后一个音，大家索性跟着一起说。'][index];
    return;
  }
  if (state.rhythmMode !== 'reply') return;
  const pattern = patterns[rhythmRound.value];
  if (index !== pattern[rhythmPosition.value]) {
    wrong(index);
    feedback.value = '节拍接岔了。试试这一个音，或者再听一次领唱。';
    return;
  }
  state.active = index;
  state.breath++;
  tapTone(index);
  rhythmPosition.value++;
  delay(rhythmTimers, () => { if (state.active === index) state.active = null; }, 270);
  if (rhythmPosition.value < pattern.length) return;
  if (rhythmRound.value === patterns.length - 1) {
    state.rhythmMode = 'done';
    feedback.value = '最后一句，大家一起接上了。营地里响起一阵笑声。';
  } else {
    state.rhythmMode = 'ready';
    rhythmRound.value++;
    rhythmPosition.value = 0;
    feedback.value = '接上了。下一轮，多听一句。';
  }
}

function readLetter(index) {
  if (locked.value || state.matched.includes(index)) return;
  state.selected = index;
  feedback.value = '';
}
function deliver(name, index) {
  if (locked.value) return;
  if (!Number.isInteger(index) || state.matched.includes(index)) {
    feedback.value = '先拿起一封家书，看看里面在牵挂谁。';
    return;
  }
  state.selected = index;
  if (letters[index].to !== name) {
    wrong(name);
    feedback.value = '这封信还没找到家。再听听信里喊的是谁。';
    return;
  }
  state.matched.push(index);
  state.selected = null;
  feedback.value = name + '把信轻轻折好，收到了怀里。';
}

const images = new Map();
function preload(url) {
  if (images.has(url)) return;
  const image = new Image();
  image.src = url;
  images.set(url, image);
}
onMounted(() => {
  [...beats.map(item => item.scene), 'group-photo', 'village', 'runner'].map(sceneUrl).forEach(preload);


});
onUnmounted(() => {
  dissolve?.skipTransition();
  cancel(rhythmTimers);
  clearTimeout(wrongTimer);
  audio?.close().catch(() => {});
  images.clear();
});
</script>

<template>
  <section class="ergou theater" :data-motion="motion" :data-beat="beat.kind" :style="{ '--chapter-light': chapter.color, '--stage-art': 'url(' + sceneUrl(beat.scene) + ')' }">
    <header class="ergou-header">
      <a class="ergou-brand" href="#/finding-li-ergou" @click.prevent="backTo('/finding-li-ergou')">← 导赏首页</a>
      <h1 class="ergou-work-title">寻找李二狗</h1>
      <div class="ergou-top-actions">
        <button type="button" :aria-pressed="motion" @click="toggleMotion">动效<span>{{ motion ? '开' : '关' }}</span></button>
        <button type="button" :aria-label="'打开回忆录，已收录 ' + completed.length + ' 份记忆'"
          @click="memoir.showModal()">回忆录<span>{{ completed.length }} / {{ chapters.length }}</span></button>
      </div>
    </header>
    <nav class="ergou-chapters" aria-label="回忆录章节">
      <button v-for="(item, index) in chapters" :key="item.title" type="button"
        :aria-current="!finished && index === chapterIndex ? 'step' : undefined" :aria-label="'第' + item.numeral + '章 ' + item.title"
        :disabled="locked" :data-seen="completed.includes(index)" @click="openChapter(index)">
        <span><b>第</b>{{ item.numeral }}<b>章</b></span>{{ item.title }}
      </button>
    </nav>

    <div class="ergou-feature">
      <div ref="book" class="ergou-book" :data-busy="locked" :data-focus="!nextEnabled" :data-journal="lateChapter && !finished">
        <div :key="stageKey" class="ergou-stage-frame" :inert="locked">
          <ErgouLate v-if="beat.journal" :kind="beat.kind"
            @response="feedback = $event" @ready="lateReady = $event" @letter="letter = $event" />
          <div v-else class="memoir-leaf" :data-scene="beat.kind">
            <ErgouClues v-if="beat.kind === 'dust'" class="dust-strips" :revealed="state.clues" @reveal="reveal" />
            <ErgouStage v-else :beat="beat" :state="state" :motion="motion"
              @open="next" @inspect="state.inspect = $event" @lamp="state.lit = !state.lit"
              @person="choosePerson" @split="rememberSplit" @echo="echo"
              @letter="readLetter" @deliver="deliver" />
          </div>
        </div>

        <div class="ergou-page" :data-feedback="!!feedback" :inert="locked">
          <div class="ergou-page-heading">
            <p class="ergou-kicker">{{ finished ? '尾声 · 回到今天' : '第' + chapter.numeral + '章 · ' + (beatIndex - chapter.first + 1) + ' / ' + count }}</p>
            <h2 ref="heading" tabindex="-1">{{ finished ? '合上回忆录' : chapter.title }}</h2>
          </div>
            <section :key="finished ? 'finished' : beat.kind" class="ergou-beat">
              <template v-if="finished">
                <p class="ergou-dialogue closing-lines"><strong>七十多年过去了。<br>我们终于找到了李二狗。<br>也记住了那些没能回家的人。</strong></p>
                <div class="ergou-actions">
                  <button type="button" class="ergou-primary" @click="memoir.showModal()"><span>翻看回忆录</span><i aria-hidden="true">→</i></button>
                  <button v-if="letter" type="button" @click="saveLetter">保存回信</button>
                  <button type="button" @click="go('/finding-li-ergou/live')">多人实时音乐共赏</button>
                  <button type="button" @click="restart">从头翻阅</button>
                  <a href="#/" @click.prevent="go('/')">返回剧场</a>
                </div>
              </template>
              <template v-else>
                <p class="ergou-dialogue" aria-live="polite">
                  <span v-if="!feedback || beat.kind === 'answer'">{{ beat.speaker }}</span>{{ feedback || beat.line }}<template v-if="beat.kind === 'village' && nextEnabled">村庄的屋檐塌了，雪落进了没有窗的屋子。</template>
                </p>

                <div v-if="beat.kind === 'cover'" class="ergou-activity">
                  <button type="button" class="ergou-primary" @click="next"><span>翻开回忆录</span><i aria-hidden="true">→</i></button>
                </div>
                <div v-else-if="beat.kind === 'dust'" class="ergou-activity">
                  <p class="ergou-instruction">沿书页上的纸条擦拭，找回名字、部队和年份。</p>
                  <div class="ergou-progress" aria-label="找到的线索">
                    <span v-for="(clue, index) in clues" :key="clue.key" :data-set="state.clues.includes(index)">
                      {{ state.clues.includes(index) ? clue.value : clue.key }}
                    </span>
                  </div>
                  <button v-if="!nextEnabled" type="button" class="ergou-quiet" @click="revealNext">轻擦下一条线索</button>
                </div>
                <p v-else-if="beat.kind === 'portraits'" class="ergou-instruction">点按合照里的标记。认不出来也可以先听听他的故事。</p>
                <div v-else-if="beat.kind === 'village'" class="ergou-activity">
                  <p class="ergou-instruction">沿画面拖动书脊，从战友身边看到村庄的另一面。</p>
                  <button v-if="!nextEnabled" type="button" class="ergou-quiet" @click="rememberSplit(100)">揭开书页</button>
                </div>
                <p v-else-if="beat.kind === 'language'" class="ergou-instruction">点按篝火旁的气泡，听三个人把同一句话说成不同的样子。</p>

                <div v-else-if="beat.kind === 'rhythm'" class="ergou-activity">
                  <div class="ergou-progress" aria-label="应答轮次">
                    <span v-for="(name, index) in roundNames" :key="name"
                      :data-set="index < rhythmRound || state.rhythmMode === 'done'" :data-current="index === rhythmRound">{{ name }}</span>
                  </div>
                  <div class="ergou-actions">
                    <button v-if="state.rhythmMode !== 'done'" type="button" :disabled="state.rhythmMode === 'lead'"
                      @click="playCall">{{ state.rhythmMode === 'reply' ? '再听一遍' : state.rhythmMode === 'lead' ? '正在领唱' : '听领唱' }}</button>
                    <button type="button" :aria-pressed="sound" @click="toggleSound">节拍声 {{ sound ? '开' : '关' }}</button>
                  </div>
                  <p v-if="state.rhythmMode === 'reply'" class="ergou-instruction">已接上 {{ rhythmPosition }} / {{ patterns[rhythmRound].length }} 拍</p>
                </div>

                <div v-else-if="beat.kind === 'letters'" class="ergou-activity">
                  <p class="ergou-instruction">点开信封读信，再把它拖给收信人。也可以选中信后点按人物。</p>
                  <Transition name="ergou-ink">
                    <div v-if="state.selected !== null" :key="state.selected" class="ergou-letter-read">
                      <img :src="sceneUrl('letter-open')" alt="">
                      <p>{{ letters[state.selected].text }}</p>
                    </div>
                  </Transition>
                  <p class="ergou-instruction">已送达 {{ state.matched.length }} / {{ letters.length }} 封</p>
                </div>
                <div v-else-if="beat.kind === 'suspect'" class="ergou-activity">
                  <div class="ergou-progress" aria-label="寻人档案"><span v-for="clue in clues" :key="clue.key" data-set="true">{{ clue.value }}</span></div>
                  <p class="ergou-instruction">把寻人档案与画面里的战友对一对。</p>
                </div>
                <p v-else-if="beat.kind === 'report'" class="ergou-instruction">帐篷里的说话声忽然停了。一个此前从未见过的身影站在门口。</p>

                <button v-if="beat.kind !== 'cover' && nextEnabled" type="button" class="ergou-primary" @click="next">
                  <span>{{ { dust: '进入1950年', arrival: '走近合照', portraits: '翻看书页背面', village: '走向营地', language: '跟他们接话', rhythm: '把欢笑夹进书页', letters: '摊开寻人档案', suspect: '听，帐外有人', report: '走近李二狗', pieces: '去看看故乡的江', merge: '翻到那个雪夜', farewell: '把信放进回忆录', viewpoints: '说出你的回答', answer: '回到爷爷身边', 'last-page': '翻开最后一页', roll: '给他们写一封信', reply: '把回信放入书中' }[beat.kind] }}</span><i aria-hidden="true">→</i>
                </button>
              </template>
            </section>

          <footer v-if="!finished" class="ergou-page-foot">
            <button v-if="!nextEnabled && beat.kind !== 'last-page'" type="button" class="ergou-quiet" @click="next">略过这段互动 →</button>
          </footer>
        </div>
      </div>

    </div>

    <footer class="memoir-controls">
      <button type="button" :disabled="locked || beatIndex === 0" @click="revisit(true)"><i aria-hidden="true">←</i> 上一节</button>
            <div v-if="trackId && !finished" class="ergou-chapter-audio">
              <div v-if="chapter.tracks.length > 1" class="ergou-actions ergou-track-list" role="group" aria-label="本章歌曲">
                <button v-for="id in chapter.tracks" :key="id" type="button" :aria-pressed="trackId === id"
                   :aria-label="soundtrack[id].name" @click="selectedTrack = id">{{ id === 'reprise' ? '《那首诗》再现' : soundtrack[id].name }}</button>
              </div>
              <GuideAudio :key="trackId" :chapter="trackId" :tracks="soundtrack" :allow-local-file="false" />
            </div>
      <button type="button" :disabled="locked" @click="revisit(false)"><i aria-hidden="true">↻</i> 重新互动</button>
    </footer>

    <dialog ref="memoir" class="ergou-memoir" aria-labelledby="ergou-memoir-title" @click.self="memoir.close()">
      <div>
        <header><h2 id="ergou-memoir-title">回忆录</h2><button type="button" @click="memoir.close()">合上 ×</button></header>
        <p>已经找回 {{ completed.length }} / {{ chapters.length }} 份记忆</p>
        <ol>
          <li v-for="(item, index) in chapters" :key="item.title">
            <strong>{{ item.title }}</strong>
            <template v-if="completed.includes(index)"><p>{{ item.note }}</p></template>
            <span v-else>等候翻开</span>
          </li>
        </ol>
      </div>
    </dialog>
  </section>
</template>
