<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import CoWatchEntry from '../components/CoWatchEntry.vue';
import CoWatchNodes from '../components/CoWatchNodes.vue';
import CoWatchStage from '../components/CoWatchStage.vue';
import { go } from '../router';
import './cowatch.css';

const works = ref([]);
const state = ref(null);
const session = ref(null);
const status = ref('');
const online = ref(false);
const catalogReady = ref(false);
const roomInput = ref(new URLSearchParams(location.search).get('room') || '');
const time = ref(0);
const scrub = ref(null);
const clockOffset = ref(0);
const chatInput = ref('');
const chatList = ref(null);
const danmakuEnabled = ref(localStorage.getItem('theater-danmaku') !== 'off');
const danmakuLanes = ref([null, null, null]);
const pendingDanmaku = [];

function fillDanmakuLanes() {
  for (const [index, entry] of danmakuLanes.value.entries()) {
    if (!entry && pendingDanmaku.length) danmakuLanes.value[index] = pendingDanmaku.shift();
  }
}

function finishDanmaku(index) {
  danmakuLanes.value[index] = null;
  fillDanmakuLanes();
}

function clearDanmaku() {
  pendingDanmaku.length = 0;
  danmakuLanes.value = [null, null, null];
}

function toggleDanmaku() {
  danmakuEnabled.value = !danmakuEnabled.value;
  localStorage.setItem('theater-danmaku', danmakuEnabled.value ? 'on' : 'off');
  if (!danmakuEnabled.value) clearDanmaku();
}

function receiveDanmaku(previous, message) {
  if (previous && previous.work !== message.work) clearDanmaku();
  if (!online.value || !previous || previous.work !== message.work || !danmakuEnabled.value) return;
  const existing = new Set(previous.chat.map(entry => entry.id));
  for (const entry of message.chat) {
    if (entry.kind !== 'report' && !existing.has(entry.id)) {
      pendingDanmaku.push(entry);
    }
  }
  if (pendingDanmaku.length > 12) pendingDanmaku.splice(0, pendingDanmaku.length - 12);
  fillDanmakuLanes();
}
const correctionMode = ref('');
const correctionText = ref('');
const correctedText = computed(() => state.value?.chat.findLast(entry => entry.kind === 'correction' && entry.answer === answer.value?.id)?.text);
const chatNotice = ref('');
const question = ref('');
const answer = ref(null);
const guideError = ref('');
const loading = ref(false);
const kind = ref('scene');
const depth = ref('brief');
const tab = ref('guide');
const labels = { scene: 'AI 解读', recommend: '同类推荐', vision: '画面解读' };
const host = computed(() => state.value && state.value.host === session.value?.id);
const work = computed(() => works.value.find(item => item.id === (state.value?.work || 'shop')));
const node = computed(() => work.value?.nodes.findLast(item => item.at <= time.value));
const canControl = computed(() => online.value && host.value);
const playing = computed(() => !!state.value?.playing && time.value < work.value?.duration);
const still = computed(() => work.value?.stills[0]);
let socket;
let retry;
let timer;
let request;
let stopped = false;
let lastSync = 0;

function format(value) {
  const seconds = Math.floor(value || 0);
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

async function api(path, data, signal) {
  const response = await fetch(path, data ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal,
  } : { signal });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.detail === 'string' ? body.detail : '服务暂不可用，请稍后重试');
  return body;
}

function send(action, value, connection = socket) {
  if (connection?.readyState === WebSocket.OPEN) connection.send(JSON.stringify({ action, value }));
}

function connect() {
  clearTimeout(retry);
  const current = session.value;
  if (!current || stopped) return;
  const connection = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/rooms/' + current.code);
  socket = connection;
  connection.onopen = () => {
    connection.send(JSON.stringify({ token: current.token }));
    send('sync', Date.now(), connection);
  };
  connection.onmessage = ({ data }) => {
    if (socket !== connection) return;
    const message = JSON.parse(data);
    if (message.type === 'error') { status.value = message.message; return; }
    if (message.type !== 'state' || message.version < (state.value?.version ?? -1)) return;
    if (typeof message.echo === 'number') clockOffset.value = message.timestamp - (message.echo + Date.now()) / 2000;
    else if (!state.value) clockOffset.value = message.timestamp - Date.now() / 1000;
    const previous = state.value;
    receiveDanmaku(previous, message);
    online.value = true;
    status.value = previous && previous.host !== message.host ? (message.host === current.id ? '你已接任主持者' : '主持者已变更') : '';
    state.value = message;
    tick();
  };
  connection.onclose = ({ code }) => {
    if (socket !== connection || stopped) return;
    online.value = false;
    if (code === 4404 || code === 1008) {
      reset();
      status.value = '房间会话已失效，请重新加入。';
      return;
    }
    status.value = '连接中断，正在重新同步…';
    retry = setTimeout(connect, 1200);
  };
}

function enter(joined) {
  session.value = joined;
  status.value = '正在连接房间…';
  sessionStorage.setItem('theater-room', JSON.stringify(joined));
  connect();
}

function reset() {
  clearDanmaku();
  clearTimeout(retry);
  const previous = socket;
  socket = undefined;
  previous?.close();
  roomInput.value = session.value?.code || roomInput.value;
  session.value = null;
  state.value = null;
  online.value = false;
  scrub.value = null;
  time.value = 0;
  status.value = '';
  sessionStorage.removeItem('theater-room');
}

function leave() { send('leave'); reset(); }

async function copyInvite() {
  const url = new URL(location.href);
  url.searchParams.set('room', session.value.code);
  url.hash = '/watch';
  try { await navigator.clipboard.writeText(url.href); status.value = '邀请链接已复制'; }
  catch { status.value = '复制不可用，可分享房间号 ' + session.value.code; }
}

function tick() {
  if (!state.value || !work.value) return;
  const { position, timestamp, playing: active } = state.value;
  time.value = Math.max(0, Math.min(work.value.duration, position + (active ? Date.now() / 1000 + clockOffset.value - timestamp : 0)));
  if (Date.now() - lastSync > 5000 && online.value) {
    lastSync = Date.now();
    send('sync', lastSync);
  }
}

function changeWork(id) {
  if (canControl.value && works.value.some(item => item.id === id)) send('work', id);
}

function seek(event) { send('seek', Number(event.target.value)); scrub.value = null; }
function chat() {
  if (!online.value || !chatInput.value.trim()) return;
  send('chat', chatInput.value.trim());
  chatInput.value = '';
}

function submitCorrection() {
  if (!online.value || !answer.value || !correctionText.value.trim()) return;
  send('correction', { answer: answer.value.id, mode: correctionMode.value, text: correctionText.value.trim() });
  correctionMode.value = '';
  correctionText.value = '';
  tab.value = 'chat';
}

watch(() => state.value?.chat.at(-1), (entry, previous) => {
  if (entry?.kind && entry.id !== previous?.id && tab.value !== 'chat') {
    chatNotice.value = entry.kind === 'report' ? '收到导赏纠错提醒' : '共赏聊天有新的导赏更正';
  }
});

async function guide(nextKind = kind.value, nextDepth = depth.value, prompt = '') {
  if (!online.value || !node.value) return;
  request?.abort();
  const controller = request = new AbortController();
  kind.value = nextKind;
  depth.value = nextDepth;
  loading.value = true;
  guideError.value = '';
  answer.value = null;
  correctionMode.value = '';
  correctionText.value = '';
  try {
    const result = await api('/api/guide', {
      work: work.value.id, venue: work.value.venue, node: node.value.id,
      kind: nextKind, depth: nextDepth, question: prompt,
      still: nextKind === 'vision' ? still.value?.id : undefined,
      room: session.value.code, token: session.value.token,
    }, controller.signal);
    if (!controller.signal.aborted) answer.value = result;
  } catch (error) {
    if (!controller.signal.aborted) guideError.value = error.message;
  } finally { if (request === controller) loading.value = false; }
}

watch([() => work.value?.id, () => node.value?.id, online], ([workId, nodeId, connected], [oldWork, oldNode, wasConnected]) => {
  if (!connected) { request?.abort(); loading.value = false; return; }
  if (workId !== oldWork || nodeId !== oldNode || !wasConnected) guide('scene', 'brief');
});
watch([() => state.value?.chat.length, () => state.value?.chat.at(-1)?.id, tab], async () => {
  await nextTick();
  if (chatList.value) chatList.value.scrollTop = chatList.value.scrollHeight;
});

onMounted(async () => {
  timer = setInterval(tick, 200);
  try {
    works.value = await api('/api/catalog');
    if (stopped) return;
    const saved = JSON.parse(sessionStorage.getItem('theater-room') || 'null');
    if (saved && (!roomInput.value || roomInput.value.toUpperCase() === saved.code)) {
      session.value = saved;
      status.value = '正在恢复房间…';
      connect();
    }
    catalogReady.value = true;
  } catch (error) { status.value = error.message; }
});
onUnmounted(() => {
  stopped = true;
  clearInterval(timer);
  clearTimeout(retry);
  request?.abort();
  socket?.close();
});
</script>

<template>
  <div class="cowatch" :data-venue="work?.venue || 'small'">
    <header class="cw-header">
      <a class="cw-brand" href="#/hall" @click.prevent="go('/hall')">多人实时 AI 导赏</a>
      <div v-if="state" class="cw-roomline">
        <span class="cw-live" :class="{ offline: !online }">{{ online ? '实时共赏' : '重连中' }}</span>
        <button class="stage-button cw-code" @click="copyInvite" title="复制邀请链接">房间 <b>{{ state.code }}</b> <span>↗</span></button>
        <button class="stage-button cw-quiet" data-variant="quiet" @click="leave">离开</button>
      </div>
      <a v-else class="stage-button cw-quiet" data-variant="quiet" href="#/hall" @click.prevent="go('/hall')">返回大剧场 ↗</a>
    </header>

    <template v-if="!state">
      <CoWatchEntry v-if="catalogReady && !session" :room="roomInput" @close="go('/hall')" @joined="enter" />
      <p v-if="status" class="cw-entry-status" role="status">{{ status }}</p>
    </template>

    <section v-else-if="work && node" class="cw-content">
      <div class="cw-heading">
        <div class="cw-title"><img :src="work.venue === 'grand' ? '/assets/grand-entrance/guide-dragonfly-flight.webp' : '/assets/shop/guide-ginkgo.png'" alt=""><div><h1>{{ work.title }}</h1></div></div>
        <div class="cw-works" aria-label="切换剧场与作品"><button class="stage-button" v-for="item in works" :key="item.id" :data-venue="item.venue" :aria-pressed="item.id === work.id" :disabled="!canControl" @click="changeWork(item.id)">{{ item.venue === 'grand' ? '大剧场' : '小剧场' }} <span>{{ item.title }}</span></button></div>
      </div>
      <p v-if="status" class="cw-status cw-toast" role="status">{{ status }}</p>
      <div class="cw-grid">
        <section class="cw-screen" aria-label="共赏舞台">
          <div class="cw-stage">
            <CoWatchStage :key="work.venue" :venue="work.venue" />
            <div v-if="danmakuEnabled" class="cw-danmaku" aria-hidden="true">
              <div v-for="(entry, index) in danmakuLanes" :key="index" class="cw-danmaku-lane">
                <span v-if="entry" :key="entry.id" class="cw-danmaku-message" @animationend="finishDanmaku(index)">{{ entry.name }} · {{ entry.text }}</span>
              </div>
            </div>
            <div class="cw-stage-caption"><p class="cw-kicker">当前艺术节点</p><h2>{{ node.title }}</h2></div>
          </div>
          <div class="cw-transport"><button class="stage-button cw-play" data-variant="solid" :disabled="!canControl" :aria-label="playing ? '暂停' : '播放'" @click="send('play', !playing)">{{ playing ? 'Ⅱ' : '▶' }}</button><time>{{ format(scrub ?? time) }}</time><input aria-label="共赏进度" type="range" min="0" :max="work.duration" step="0.1" :value="scrub ?? time" :disabled="!canControl" @input="scrub = Number($event.target.value)" @change="seek"><time>{{ format(work.duration) }}</time>
            <button type="button" class="stage-button cw-danmaku-toggle" role="switch" aria-label="弹幕" :aria-checked="danmakuEnabled" @click="toggleDanmaku">弹幕{{ danmakuEnabled ? '开' : '关' }}</button>
          </div>
          <CoWatchNodes :work="work" :node="node" :control="canControl" @select="send('node', $event)" />
        </section>

        <aside class="cw-sidebar">
          <div class="cw-tabs"><button class="stage-button" :aria-pressed="tab === 'guide'" @click="tab = 'guide'">✦ AI 导赏</button><button class="stage-button" :aria-pressed="tab === 'chat'" @click="tab = 'chat'; chatNotice = ''">共赏聊天 <span>{{ state.chat.length }}</span></button></div>
          <div v-if="tab === 'guide'" class="cw-guide stage-enter">
            <button v-if="chatNotice" class="stage-button cw-chat-notice" @click="tab = 'chat'; chatNotice = ''">{{ chatNotice }}</button>
            <p class="cw-kicker">{{ work.title }} / {{ node.title }}</p>
            <div class="cw-modes"><button class="stage-button" v-for="(label, id) in labels" :key="id" :aria-pressed="kind === id" :disabled="!online || (id === 'vision' && !still)" :title="id === 'vision' && !still ? '待补充剧照' : undefined" @click="guide(id)">{{ label }}</button></div>
            <div v-if="kind === 'vision' && still" class="cw-still"><img :src="still.image" :alt="still.label"><span>{{ still.label }}</span></div>
            <div class="cw-answer" aria-live="polite" :aria-busy="loading">
              <p v-if="loading" class="cw-muted">正在读取当前节点的作品资料…</p>
              <template v-else-if="answer"><p>{{ correctedText || answer.text }}</p><small v-if="answer.notice && !correctedText">{{ answer.notice }}</small></template>
              <p v-else-if="guideError" role="alert">{{ guideError }}</p><p v-else>{{ node.brief }}</p>
            </div>
            <div class="cw-guide-actions"><button class="stage-button" :aria-pressed="depth === 'brief'" :disabled="!online" @click="guide(kind, 'brief')">简要了解</button><button class="stage-button" :aria-pressed="depth === 'detail'" :disabled="!online" @click="guide(kind, 'detail')">进一步了解</button><button class="stage-button" v-if="answer" :disabled="!online" @click="send('share', answer.id)">分享给房间 ↗</button></div>
            <details v-if="answer && online" :key="answer.id" class="cw-correction">
              <summary>纠错</summary>
              <div class="cw-guide-actions">
                <button class="stage-button" :aria-pressed="correctionMode === 'report'" @click="correctionMode = 'report'">告知主持</button>
                <button class="stage-button" :aria-pressed="correctionMode === 'correction'" @click="correctionMode = 'correction'">自己更正</button>
              </div>
              <form v-if="correctionMode" @submit.prevent="submitCorrection">
                <textarea v-model="correctionText" aria-label="纠错内容" maxlength="400" :placeholder="correctionMode === 'report' ? '告诉主持者哪里可能有误' : '填写更正后的内容'"></textarea>
                <button class="stage-button" type="submit" :disabled="!correctionText.trim()">{{ correctionMode === 'report' ? '发送给主持' : '发布到共赏聊天' }}</button>
              </form>
            </details>
            <form class="cw-question" @submit.prevent="guide(kind, depth, question.trim()); question = ''"><input v-model="question" aria-label="关于这一幕的提问" placeholder="问问这一幕的舞台细节…" maxlength="300"><button class="stage-button" data-variant="solid" :disabled="!online || !question.trim() || loading" aria-label="发送导赏问题">↑</button></form>
            <p class="cw-muted cw-disclaimer">导赏用于辅助欣赏。请以作品资料和演出为准。</p>
            <article v-if="state.shared" class="cw-shared" aria-live="polite"><p class="cw-kicker">房间共享导赏 · {{ work.nodes.find(item => item.id === state.shared.node)?.title }}</p><p>{{ state.shared.text }}</p></article>
          </div>
          <div v-else class="cw-chat stage-enter"><h2>共赏聊天</h2><div ref="chatList" class="cw-messages" aria-live="polite"><p v-if="!state.chat.length" class="cw-muted">说说你在舞台上发现了什么。</p><div v-for="entry in state.chat" :key="entry.id"><strong>{{ entry.name }}<template v-if="entry.kind"> · {{ entry.kind === 'report' ? '告知主持' : '导赏更正' }} · {{ entry.chapter }}</template></strong><p>{{ entry.text }}</p></div></div><form class="cw-question" @submit.prevent="chat"><input v-model="chatInput" aria-label="聊天内容" placeholder="给同场观众留言…" maxlength="400"><button class="stage-button" data-variant="solid" :disabled="!online || !chatInput.trim()" aria-label="发送聊天">↑</button></form></div>
          <footer class="cw-members"><span class="cw-live">{{ state.members.length }} 人在场</span><span v-for="member in state.members" :key="member.id">{{ member.name }}{{ member.id === session.id ? '（你）' : '' }}<small v-if="member.id === state.host">主持</small></span></footer>
        </aside>
      </div>
    </section>
  </div>
</template>