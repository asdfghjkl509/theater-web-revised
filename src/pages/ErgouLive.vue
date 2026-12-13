<script setup>
import { computed, ref, shallowRef, onBeforeUnmount, watch, nextTick } from 'vue';
import { route, go } from '../router';
import { describeSeat } from '../seats';
import { finaleTransitionMs, groupFrame, cues, cueAt, duration as filmDuration, moods, modes, photos, positionAt, sets } from '../ergouScore';
import { lyricAt } from '../ergouLyrics';
import { people } from '../ergouIntro.json';
import EnsembleStage from '../components/EnsembleStage.vue';
import LiveGuide from '../components/LiveGuide.vue';
import TicketPrinter from '../components/TicketPrinter.vue';

const code = ref(route.value.params.code || '');
const name = ref(localStorage.getItem('ergou-name') || '');
const room = shallowRef();
const manifest = shallowRef();
const seats = computed(() => manifest.value?.seats.map(describeSeat) || []);
const seatNames = computed(() => new Map(seats.value.map(s => [s.id,s.label])));
const taken = computed(() => new Map(room.value.members.map(m => [m.seat,m.name])));
const me = computed(() => room.value?.members.find(m => m.id === session?.id));
const host = computed(() => room.value.members.find(m => m.id === room.value.host));
const owner = computed(() => me.value.id === room.value.host);
const online = computed(() => room.value.members.filter(m => !m.expires));
const ready = computed(() => online.value.filter(m => m.ready).length);
const stage = ref();
const inSeat = ref(false);
const loaded = ref(false);
const retry = ref(0);
const map = ref();
watch([map,seats],(_,previous,cleanup) => {
  const el = map.value;
  if (!el) return;
  const observer = new ResizeObserver(() => { el.scrollLeft = (el.scrollWidth-el.clientWidth)/2; });
  observer.observe(el);
  cleanup(() => observer.disconnect());
},{flush:'post'});
const hover = ref('');
const busy = ref(false);
const notice = ref('');
const now = ref(Date.now());
const message = ref('');
const historyBox = ref();
const note = ref('');
const ticket = ref();
const panel = ref('');
const assistant = ref();
const speaking = ref(false);
const volume = ref(.8);
const commentsOn = ref(true);
const player = ref();
const copied = ref(false);
const showing = computed(() => room.value?.phase === 'show');
function toggle(view) { panel.value = panel.value===view ? '' : view; }
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else player.value.requestFullscreen?.();
}
function press(event) {
  const target = event.target.closest('button:not(:disabled),a');
  if (!target || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  target.animate([{scale:1},{scale:.92,offset:.24},{scale:1.04,offset:.65},{scale:1}],{duration:380,easing:'ease-out'});
  if (!target.matches('.burst,.send')) return;
  const box = target.getBoundingClientRect();
  const count = target.matches('.send') ? 1 : 12;
  for (let i=0;i<count;i++) {
    const dot = document.createElement('span');
    const angle = 2*Math.PI*i/count;
    dot.style.cssText = 'pointer-events:none;position:fixed;z-index:90;color:#ffdd85;left:'+(box.left+box.width/2)+'px;top:'+(box.top+box.height/2)+'px';
    dot.textContent = count===1 ? '➤' : '✦';
    document.body.append(dot);
    const end = count===1 ? 'translate(70px,-95px) rotate(-45deg)' : 'translate('+65*Math.cos(angle)+'px,'+55*Math.sin(angle)+'px)';
    dot.animate([{transform:'scale(.4)'},{transform:end,opacity:0}],{duration:660,easing:'ease-out'}).finished.then(()=>dot.remove());
  }
}
const set = ref(0);
const pos = computed(() => positionAt(room.value,now.value));
const mediaTime = ref(0);
const cue = computed(() => cueAt(mediaTime.value));
const lyric = computed(() => lyricAt(mediaTime.value));
const seatedTrio = computed(() => watching.value && !room.value.playing && room.value.position === groupFrame);
const trio = [3,0,1];
const localPerson = ref(null);
function openProfile(id) {
  if (owner.value && showing.value) send('person', id);
  else localPerson.value = id;
  dismissed.value = false;
}
const track = computed(() => cues[cue.value]);
const watching = computed(() => showing.value && room.value.mode==='video');
const person = computed(() => people.items[localPerson.value ?? room.value?.person]);
const dismissed = ref(false);
watch(() => room.value?.person, () => { localPerson.value = null; dismissed.value = false; });
watch(seatedTrio, active => { if (!active) localPerson.value = null; });
watch(() => room.value?.mode, () => { if (panel.value==='互动') panel.value='交流'; });
function closePerson() {
  localPerson.value = null;
  if (owner.value && showing.value) send('person',null);
  else dismissed.value = true;
}
const dimming = computed(() => now.value < room.value.ended + finaleTransitionMs);
const finale = computed(() => room.value.phase === 'finale');
const lobby = computed(() => room.value.phase === 'lobby');
const label = computed(() => seatNames.value.get(me.value?.seat));
const clock = stamp => new Date(stamp).toLocaleTimeString('zh-CN',{hour12:false});
const duration = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0');
let socket, session, offset=0, reconnect, toast, synced=false;
const timer = setInterval(() => { now.value = Date.now()+offset; },100);
let seq = Date.now()*1000, lastSeen;
const pending = new Map();
const heartbeat = setInterval(() => {
  if (socket?.readyState !== 1) return;
  if (Date.now()-lastSeen > 22000) socket.close();
  else send('sync',Date.now());
},10000);
function frame(type,payload) {
  return JSON.stringify({ version:1,type:type.toUpperCase(),seq:++seq,timestamp:Date.now(),payload });
}
function notify(text) {
  notice.value = text;
  clearTimeout(toast);
  toast = setTimeout(() => notice.value='',4000);
}
function send(action,value) {
  if (socket?.readyState !== 1) return false;
  const data = frame(action,{value});
  if (!['sync','signal','ai','rhythm','leave','snapshot','caption'].includes(action)) pending.set(seq,data);
  socket.send(data);
  return seq;
}
function connect(action,number) {
  if (!/^\d{6}$/.test(number)) return notify('请填写六位数字房间码');
  busy.value = true;
  localStorage.setItem('ergou-name', name.value);
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://')+location.host+'/ws/ergou/'+number);
  socket = ws;
  ws.onopen = () => {
    lastSeen = Date.now();
    ws.send(frame(session ? 'resume' : action,{name:name.value,token:session?.token}));
  };
  ws.onmessage = ({data}) => {
    if (socket !== ws) return;
    lastSeen = Date.now();
    const packet = JSON.parse(data);
    const event = packet.payload || packet;
    if (event.type === 'ack' || event.type === 'error') pending.delete(event.seq);
    if (['signal','answer','error'].includes(event.type)) assistant.value?.receive(event);
    if (event.patch) {
      const current = room.value;
      if (!current || current.version + 1 !== event.version) return send('snapshot');
      const next = { ...current,...event.patch,version:event.version };
      if (event.entry) next.chat = [...current.chat,event.entry].slice(-300);
      if (event.member) next.members = current.members.map(m => m.id === event.member.id ? {...m,...event.member} : m);
      if (event.type === 'caption') next.transcript = [...(current.transcript || []),event.patch.caption.text].slice(-60);
      room.value = next;
      if (event.type === 'poll') panel.value = '导赏';
      if (event.type === 'card' && owner.value) notify('导赏卡已分享到剧场交流');
      return;
    }
    if (event.type === 'error') return notify(event.message);
    if (event.type === 'joined') {
      session = event;
      sessionStorage.setItem('ergou-live',JSON.stringify(event));
      for (const data of pending.values()) ws.send(data);
      code.value = number;
      send('sync',Date.now());
    } else if (event.type === 'clock') {
      offset = event.now - (event.echo+Date.now())/2;
      synced = true;
    } else if (event.type === 'state') {
      if (!synced) offset = event.now-Date.now();
      room.value = event;
      busy.value = false;
      if (!lobby.value) inSeat.value = true;
    }
  };
  ws.onclose = e => {
    if (socket !== ws) return;
    assistant.value?.stop();
    if (session && ![4404,4000,1008].includes(e.code)) {
      busy.value = true;
      reconnect = setTimeout(() => connect('join',number),1400);
    } else {
      if (!notice.value) notify(e.code===4000 ? '房间已在其他窗口打开' : '连接已关闭，请重新加入');
      leave();
    }
  };
}
function create() {
  connect('create',String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000));
}
function disconnect() {
  clearTimeout(reconnect);
  socket?.close();
  socket = null;
}
function leave() {
  send('leave');
  disconnect();
  sessionStorage.removeItem('ergou-live');
  pending.clear();
  session = null;
  room.value = null;
  ticket.value = null;
  set.value = 0;
  panel.value = '';
  busy.value = inSeat.value = loaded.value = synced = false;
  message.value = note.value = hover.value = '';
}
async function invite() {
  const link = location.href.split('#')[0]+'#/finding-li-ergou/live/'+room.value.code;
  try { await navigator.clipboard.writeText(link); copied.value=true; setTimeout(()=>copied.value=false,1800); }
  catch { window.prompt('复制邀请链接',link); }
}
async function loadSeats() {
  try { manifest.value = await (await fetch('/assets/seat_manifest.json')).json(); }
  catch { notify('座位图载入失败，请重试'); }
}
loadSeats();
const saved = JSON.parse(sessionStorage.getItem('ergou-live') || 'null');
if (saved && (!code.value || code.value===saved.code)) {
  session = saved;
  connect('join',saved.code);
}
function choose(id) {
  if (taken.value.has(id) && me.value.seat !== id) return notify('该座位已有观众');
  send('seat',id);
}
function enter() {
  if (me.value.loaded) send('loaded',false);
  loaded.value = false;
  panel.value = '观众';
  inSeat.value = true;
}
function markLoaded() {
  loaded.value = true;
  if (lobby.value) send('loaded',true);
}
watch(() => room.value?.phase,phase => {
  localPerson.value = null;
  if (phase === 'countdown') {
    ticket.value = null;
    note.value = '';
    mediaTime.value = 0;
  }
  if (phase === 'show' || phase === 'finale') panel.value = '交流';
});
function prepare() {
  if (!me.value.ready) stage.value.unlock();
  send('ready',!me.value.ready);
}
function chat() {
  if (message.value.trim() && send('chat',message.value)) message.value='';
}
watch([panel, () => room.value?.chat.at(-1)?.id],async () => {
  await nextTick();
  if (historyBox.value) historyBox.value.scrollTop = historyBox.value.scrollHeight;
});
function issue() {
  const r = room.value;
  const date = new Date(me.value.completedAt || r.ended);
  const record = {
    letter:assistant.value?.letter,
    memory:assistant.value?.memory,
    name:me.value.name, seat:label.value, serial:me.value.serial || r.code+'-'+me.value.id.slice(0,6),
    date:date.toLocaleDateString('sv-SE')+' '+clock(date), code:r.code,
    time:duration(r.watched/1000), count:r.audience, note:note.value.trim(),
  };
  try {
    localStorage.setItem('ergou-ticket-'+record.serial, JSON.stringify(record));
    notify('《寻找李二狗》票根已点亮，可在首页票夹查看');
  }
  catch { notify('本机存储已满，请下载票根'); }
  ticket.value = record;
}
onBeforeUnmount(() => {
  disconnect();
  clearInterval(timer);
  clearInterval(heartbeat);
  clearTimeout(toast);
});
</script>
<template>
  <section class="live" :class="{entry:!room,booking:room&&!inSeat}" @click.capture="press">
    <header>
      <a class="brand" href="#/" @click.prevent="go('/')">山河有声</a>
      <button class="current" @click="go('/finding-li-ergou')">戏剧舞台</button>
      <button @click="go('/music')">音乐声场</button><button @click="go('/about')">关于我们</button>
    </header>
    <p v-if="notice || busy" class="notice" role="status">{{ notice || (room ? '连接中断，正在重连…' : '正在连接剧场…') }}</p>
    <div v-if="!room" class="welcome">
      <img class="art" src="/assets/ergou/still-entrance.webp" alt="《寻找李二狗》舞台剧照">
      <form class="paper admission" @submit.prevent="connect('join',code)">
        <h1>多人共赏剧场</h1><p>山河有声互动剧场 · 大剧场</p>
        <label>观演昵称<input v-model.trim="name" maxlength="16" placeholder="观众" autocomplete="nickname"></label>
        <button type="button" class="red" :disabled="busy" @click="create">创建私人房间</button>
        <div class="divider">或凭房间码加入</div>
        <div class="row"><input v-model.trim="code" aria-label="房间码" inputmode="numeric" maxlength="6" placeholder="六位房间码"><button :disabled="busy">加入房间</button></div>
        <button type="button" class="link" :disabled="busy" @click="connect('join','000000')">进入公开共赏厅</button>
      </form>
    </div>
    <template v-else-if="me">
      <div v-if="!inSeat" class="seatTitle"><h1>座位选择</h1>《寻找李二狗》互动剧场　·　选择你的观演座位</div>
      <div class="layout">
        <section v-if="!inSeat" class="paper plan">
          <div class="legend"><span>主层池座</span><span>一层楼座</span><span>二层楼座</span></div>
          <div ref="map" class="scroll"><svg viewBox="0 10 900 369" aria-label="大剧场平面选座图">
            <defs><linearGradient v-for="(c,i) in ['#e58679','#efb04d','#57928e']" :id="'tier'+i" :key="i" x2="0" y2="1"><stop :stop-color="['#ffc1b4','#ffe297','#a4ddd2'][i]"/><stop offset="1" :stop-color="c"/></linearGradient></defs>
            <path d="M174 51 Q450 -5 726 51" class="arc"/>
            <text x="450" y="58" text-anchor="middle">舞　台</text>
              <g v-for="s in seats" :key="s.id" :transform="'translate('+(450+s.x*20+Math.sign(s.x)*[0,30,110][s.level])+','+(33+(s.z+12)*13.45)+')'"
                :fill="'url(#tier'+s.level+')'" tabindex="0" role="button" :aria-label="s.label" :aria-pressed="me.seat===s.id" :class="{mine:me.seat===s.id,occupied:taken.has(s.id)}"
                @focus="hover=s.label" @mouseenter="hover=s.label" @mouseleave="hover=''" @click="choose(s.id)" @keydown.enter.prevent="choose(s.id)" @keydown.space.prevent="choose(s.id)">
                <title>{{ s.label }} {{ taken.get(s.id) }}</title><rect x="-7.5" y="-6" width="15" height="12" rx="2"/><path d="M-3 -3 L3 3 M-3 3 L3 -3"/>
              </g>
            </svg></div>
            <button v-if="!manifest" @click="loadSeats">重新载入座位图</button>
          <div class="legend key"><span>可选座位</span><span>已选座位</span><span>不可选座</span></div>
        </section>
        <div v-else ref="player" class="player">
          <nav v-if="showing" class="modebar" aria-label="共赏方式">
            <button v-for="(name,key) in modes" :key="key" :aria-pressed="room.mode===key" :disabled="!owner" @click="send('mode',key)">{{name}}</button>
          </nav>
          <div id="stage-effects"></div>
          <EnsembleStage v-if="manifest" :set="set" ref="stage" :key="retry" :state="room" :now="now" :seat="me.seat" :manifest="manifest" :volume="speaking || assistant?.listening ? volume*.22 : volume" :comments-on="commentsOn && !track.quiet && !seatedTrio" @time="mediaTime=$event" @loaded="markLoaded" @retry="retry++">
            <div v-if="watching" class="filmOverlay">
              <img v-if="seatedTrio" class="freeze" src="/assets/ergou/group-frame.webp" alt="《家书》合影，前排从左至右为秀儿、常卫国、李二狗">
              <div v-else-if="lyric" class="lyric">{{lyric}}</div>
              <div v-if="seatedTrio" class="trio">
                <button v-for="id in trio" :key="id" :aria-label="people.items[id].name+'人物档案'" @click="openProfile(id)"><span>{{people.items[id].name}}</span></button>
              </div>
            </div>
            <div v-if="finale || lobby" class="bill"><strong>寻找李二狗</strong><small>{{lobby?'等待开演':'谢幕 · 万家灯火'}}</small></div>
            <section v-if="person && !dismissed" class="portrait" role="dialog" :aria-label="person.name" @keydown.esc="closePerson">
              <div>
                <div class="profile-heading">
                  <h2>{{person.name}}</h2>
                  <button @click="assistant.talk(person.name);closePerson()">与角色对话</button>
                  <button @click="closePerson">关闭</button>
                </div>
                <div class="profile-body" :key="person.name">
                  <small>{{person.tags.join(' · ')}}</small>
                  <p v-for="line in person.bio" :key="line">{{line}}</p>
                </div>
              </div>
            </section>
          </EnsembleStage>
          <div v-if="lobby" class="row bottom">
            <button @click="send('loaded',false);panel='';inSeat=false">返回选座</button>
            <span>已准备 {{ ready }} / {{ room.members.length }}</span>
            <button :disabled="!loaded || !me.loaded" :class="{red:!me.ready}" @click="prepare">{{ me.ready ? '取消准备' : '准备就绪' }}</button>
            <button v-if="owner" class="red" :disabled="ready!==room.members.length" @click="send('start')">正式开演</button>
          </div>
          <div v-if="showing && room.mode==='photos'" class="row bottom">
            <button v-if="owner" @click="send('photo',(room.photo+photos.length-1)%photos.length)">上一张</button>
            <span>剧照 {{room.photo+1}} / {{photos.length}}</span>
            <button v-if="owner" @click="send('photo',(room.photo+1)%photos.length)">下一张</button>
          </div>
          <div v-if="showing && room.mode==='stage'" class="row bottom">
            <button v-for="(title,i) in sets" :key="title" :aria-pressed="set===i" @click="set=i">{{title}}</button>
          </div>
          <div v-if="watching" class="transport row">
            <button v-if="owner" class="round" :aria-label="room.playing?'暂停':'播放'" @click="send('play',!room.playing)">{{ room.playing?'Ⅱ':'▶' }}</button>
            <span v-else>{{ room.playing?'共赏中':'已暂停' }}</span>
            <small>{{ duration(pos) }} / {{ duration(filmDuration) }}</small>
            <input aria-label="播放进度" type="range" min="0" :max="filmDuration" :value="pos" :disabled="!owner" @change="send('seek',Number($event.target.value))">
            <button aria-label="切换静音" @click="volume=volume?0:.8">{{ volume?'音量':'静音' }}</button>
            <input class="volume" type="range" aria-label="音量" min="0" max="1" step=".05" v-model.number="volume">
            <button v-if="owner" @click="send('groupFrame')" :disabled="seatedTrio">定位人物合影</button>
            <button @click="fullscreen">全屏</button>
          </div>
          <div id="stage-actions"></div>
          <div v-if="finale" class="controls">
            <div class="row"><button class="burst" @click="stage.unlock();send('applause')">献上掌声 · {{ room.members.filter(m=>m.clap).length }} 人</button>
              <button class="burst" :disabled="dimming || me.lit" @click="send('light')">{{ dimming ? '灯光渐暗中' : me.lit ? '已点亮' : '点亮我的座位' }} · {{ room.members.filter(m=>m.lit).length }} 盏</button><button class="red" @click="issue()">领取纪念票根</button><button v-if="me.sent" @click="assistant.read()">拆阅回信</button>
              <button v-if="owner" @click="send('replay')">重新欣赏</button></div>
            <p>如果可以给七十多年前的他们带去今天的一份记忆，你最想告诉他们什么？</p>
            <div class="row"><input v-model="note" maxlength="200" placeholder="写下感悟，随票根保存在本机"><button class="burst" :disabled="!note.trim()" @click="send('reflection',note)">分享到留言墙</button></div>
          </div>
        </div>
        <aside>
          <div class="paper info">
            <h2 v-if="!inSeat">房间信息</h2>
            <div class="stats">
              <button @click="invite"><svg viewBox="0 0 24 24"><path d="M2 5h20v5a2 2 0 000 4v5H2v-5a2 2 0 000-4zM15 5v14"/></svg>{{copied?'已复制邀请':'房间编号'}}<b>{{room.code}}</b></button>
              <button @click="inSeat ? panel='观众' : toggle('观众')"><svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M5 20v-2a7 5 0 0114 0v2zM5 6a3 3 0 000 6M19 6a3 3 0 010 6M1 19v-3l3-2M23 19v-3l-3-2"/></svg>在线观众<b>{{online.length}} / 30</b></button>
              <button @click="inSeat ? panel='观众' : toggle('观众')"><svg viewBox="0 0 24 24"><path d="M2 6l5 4 5-7 5 7 5-4-3 13H5zM5 16h14"/></svg>房间主持<b>{{host.name}}</b></button>
            </div>
            <template v-if="!inSeat">
              <button class="red confirm" :disabled="!me.seat||busy" @click="enter">确认选座</button>
              <button class="back" @click="leave">返回</button>
              <div class="tips"><strong>{{ hover || label || '温馨提示' }}</strong>
                <p>开房时间　{{clock(room.created)}}</p><p>已准备 {{ready}} 人 · 每人限选一座</p>
                <button @click="invite">{{copied?'✓ 链接已复制':'复制邀请链接'}}</button></div>
            </template>
          </div>
          <div v-if="watching" class="paper nowPlaying" aria-live="polite">
            <small>{{track.speech?'现场环节':'当前唱段'}}　{{duration(track.at)}} 起</small>
            <h2>{{track.title}}</h2><small v-if="track.note">{{track.note}}</small>
          </div>
          <section v-if="inSeat" class="paper activity">
            <nav>
              <button :class="{active:panel==='观众'}" @click="panel='观众'">同场观众</button>
              <button :class="{active:!['观众','人物','导赏'].includes(panel)}" @click="panel='交流'">{{ finale?'留言墙':'剧场交流' }}</button>
              <button v-if="showing || finale" :class="{active:panel==='人物'}" @click="panel='人物'">人物</button>
              <button v-if="showing || finale" :class="{active:panel==='导赏'}" @click="panel='导赏'">AI 导赏</button>
            </nav>
            <LiveGuide v-if="showing || finale" v-show="panel==='导赏'" ref="assistant" :key="room.startAt" :room="room" :me="me" :send="send" :seconds="mediaTime" :now="now" :seat="label" :watched="duration(room.watched/1000)" @save="issue" @speak="speaking=$event" @notify="notify" @open="panel='导赏'"/>
            <div v-if="panel==='人物' && (showing || finale)" class="castList">
              <button v-for="(item,i) in people.items" :key="item.name" @click="openProfile(i)">{{item.name}}</button>
            </div>
            <template v-else-if="panel==='观众'">
        <div class="roster">
          <div v-for="m in room.members" :key="m.id"><span>{{ m.name }}{{ m.id===me.id?'（我）':'' }}</span><strong>{{ m.id===room.host?'主持人':'观众' }}</strong>
            <small>{{ m.expires?'重连中':finale && m.lit?'已点灯':!lobby?'已入座':m.ready?'已准备':m.loaded?'已载入':m.seat?'已选座':'选座中' }}</small>
            <p>{{ seatNames.get(m.seat) }}</p></div>
        </div>
            </template>
            <template v-else-if="panel!=='导赏'">
          <button v-if="watching" :disabled="track.quiet" @click="commentsOn=!commentsOn">{{track.quiet?'静默 · 仅侧栏':commentsOn?'关闭舞台弹幕':'开启舞台弹幕'}}</button>
          <div class="messages" ref="historyBox">
            <template v-if="finale"><p v-for="m in room.members.filter(m=>m.note)" :key="m.id"><b>{{ m.name }} · 感悟</b><br>{{ m.note }}</p></template>
            <template v-for="m in room.chat" :key="m.id">
              <button v-if="m.kind==='card'" class="chat-card" @click="assistant.viewCard(m)">
                <b>主持人分享 · 导赏卡</b> <small>{{clock(m.at)}}</small>
                <span v-if="m.question" class="card-question">问 · {{m.question}}</span>
                <span>{{m.text}}</span>
                查看全文 ›
              </button>
              <p v-else><b>{{ m.name }}</b>　<small>{{ clock(m.at) }}</small><br>{{ m.text }}</p>
            </template>
          </div>
          <form class="row" @submit.prevent="chat"><input v-model="message" placeholder="说点什么…" maxlength="160"><button class="red send" :disabled="!message.trim()">发送</button></form>
            </template>
          </section>
        </aside>
      </div>
      <template v-if="inSeat">
        <footer class="row"><button @click="leave">离开房间</button><span>{{label}}　·　{{clock(now)}}</span>
          <button v-if="watching && !track.speech" @click="toggle('互动')">{{track.rhythm?'节奏应答':'音乐感受'}}</button>
          <button v-if="owner && showing" @click="send('finish')">谢幕</button><button v-if="lobby" @click="invite">{{copied?'✓ 已复制':'邀请朋友'}}</button>
        </footer>
      </template>
      <div v-if="(!inSeat && panel==='观众') || (showing && panel==='互动')" class="drawer paper">
        <div class="row"><h2>{{inSeat?'观众互动':'同场观众'}}</h2><button @click="panel=''">收起</button></div>
        <template v-if="panel==='互动' && showing">
            <p>{{track.rhythm?'跟随音乐点击节拍':'这一段音乐让你感受到什么？'}}</p>
            <div v-if="track.rhythm" class="row rhythm" :class="{wave:now-room.wave<320}">全场 {{ room.beats }} 拍
              <button class="burst" v-for="i in 6" :key="i" :class="{red:Math.floor(pos/.414)%6===i-1}" :disabled="!room.playing" @click="send('rhythm')">{{ i }}</button>点击应答</div>
            <div v-else class="row moods"><button v-for="(m,i) in moods" :key="m" :class="{red:me.votes[cue]===m}" @click="send('reaction',m)">{{ m }} {{ room.votes[cue][i] }}</button></div>
        </template>
        <div v-else class="roster">
          <div v-for="m in room.members" :key="m.id"><span>{{ m.name }}{{ m.id===me.id?'（我）':'' }}</span><strong>{{ m.id===room.host?'主持人':'观众' }}</strong>
            <small>{{ m.expires?'重连中':finale && m.lit?'已点灯':!lobby?'已入座':m.ready?'已准备':m.loaded?'已载入':m.seat?'已选座':'选座中' }}</small>
            <p>{{ seatNames.get(m.seat) }}</p></div>
        </div>
      </div>
      <TicketPrinter v-if="ticket" :record="ticket" @close="ticket=null"/>
    </template>
  </section>
</template>
<style scoped src="./ergou-live.css"></style>
