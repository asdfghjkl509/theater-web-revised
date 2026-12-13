<script setup>
import { computed, ref, watch, onBeforeUnmount, nextTick } from 'vue';
import { cueAt, cues } from '../ergouScore';
import { notes, questions, topics } from '../stageNotes';
import { stageVoice } from '../stageVoice';
import StageStudio from './StageStudio.vue';
const props = defineProps(['room','me','seconds','now','send','seat','watched']);
const emit = defineEmits(['notify','open','speak','save']);
const studio = ref();
const memory = computed(()=>studio.value?.memory);
const host = computed(()=>props.me.id === props.room.host);
const finale = computed(()=>props.room.phase === 'finale');
const node = computed(()=>cueAt(props.seconds));
const time = computed(()=>[Math.floor(props.seconds/60),Math.floor(props.seconds%60)].map(n=>String(n).padStart(2,'0')).join(':'));
const key = 'stage-'+props.me.id+'-'+props.room.startAt;
const state = ref(JSON.parse(sessionStorage.getItem(key) || '{}'));
watch(state,value=>{
  try { sessionStorage.setItem(key,JSON.stringify(value)); } catch { emit('notify','本机记录空间不足'); }
},{deep:true});
const letter = computed(()=>props.me.sent ? state.value.letter : '');
const pending = new Map();
const sources = {video:'现场视频',script:'剧本整理稿',compare:'两版对照'};
const source = ref('video');
function ask(kind,question='',name='',history='',basis='video') {
  return new Promise(resolve=>{
    const seq = props.send('ai',{kind,question,name,history,source:basis});
    const fail = {failed:true,text:'连接中断，请重试'};
    if (!seq) return resolve(fail);
    const timer = setTimeout(()=>receive({...fail,seq}),28000);
    pending.set(seq,result=>{ clearTimeout(timer); resolve(result); });
  });
}
const { mic, openingMic, listen, listening, speak, speaking, stopSpeech, signal, recognize, recording, bilingual, stop } = stageVoice(props,emit,ask);
let submission;
function receive(event) {
  if (event.type === 'signal') return signal(event);
  if (event.type === 'error' && event.seq === submission) submission = null;
  pending.get(event.seq)?.(event.type === 'error' ? {failed:true,text:event.message} : event);
  pending.delete(event.seq);
}
onBeforeUnmount(()=>{ for (const seq of pending.keys()) receive({seq,failed:true,text:'连接中断'}); });
const role = ref('');
const chat = computed(()=>state.value[role.value || 'guide'] || []);
const question = ref('');
const busy = ref(false);
const box = ref();
function talk(name) {
  role.value = name;
  question.value = '';
  emit('open');
  nextTick(()=>{
    box.value.scrollTop = box.value.scrollHeight;
    box.value.scrollIntoView({block:'nearest'});
  });
}
async function query(text,voice=false,kind=role.value ? 'role' : 'guide') {
  if (busy.value || !text.trim()) return;
  const name = role.value;
  const id = name || 'guide';
  const basis = kind==='guide' ? source.value : undefined;
  const history = JSON.stringify(chat.value.filter(item=>item.source===basis && item.node<=node.value && !item.failed && !item.local).slice(-3));
  busy.value = true;
  question.value = '';
  const index = node.value;
  const result = await ask(kind,text,name,history,basis);
  state.value[id] = [...(state.value[id] || []),{question:text,text:result.text,source:result.source,pages:result.pages,failed:result.failed,local:result.local,node:index}].slice(-30);
  busy.value = false;
  if (box.value && voice && !result.failed && !props.room.mic) speak(result.text);
  await nextTick();
  if (!box.value) return;
  const latest = box.value.querySelector('.answer:last-of-type');
  if (latest) box.value.scrollTop += latest.getBoundingClientRect().top - box.value.getBoundingClientRect().top - box.value.querySelector('.heading').offsetHeight;
}
const dialog = ref();
const draft = ref(state.value.letter || '');
const topic = ref(0);
const hint = ref('');
const waiting = ref(false);
const failure = ref('');
function read() { if (!dialog.value?.open) dialog.value?.showModal(); }
const cardDialog = ref();
const selectedCard = ref();
async function viewCard(card) {
  selectedCard.value = card;
  await nextTick();
  cardDialog.value?.showModal();
}
watch(()=>props.room.poll?.node,()=>{ role.value = ''; if (box.value) box.value.scrollTop = 0; });
async function inspire() {
  hint.value = '正在寻找灵感…';
  const index = topic.value;
  const result = await ask('inspire',topics[index]);
  if (index === topic.value) hint.value = result.failed ? ['下课铃响时，你最想带他去校园的哪个角落？','最近哪一段路上的风景让你驻足？','餐桌上哪道菜让你想起家人？','你想带他坐哪一趟车，去看谁？','今天有什么小事，让你想写这封信？'][index] : result.text;
}
function post() {
  if (submission || !draft.value.trim()) return;
  state.value.letter = draft.value.trim();
  submission = props.send('letter');
  if (!submission) emit('notify','正在重连，请稍后再寄');
}
async function reply() {
  if (!letter.value || state.value.reply || waiting.value) return;
  waiting.value = true;
  const result = await ask('reply',letter.value);
  if (result.failed) failure.value = result.text;
  else {
    state.value.reply = result.text;
    state.value.localReply = result.local;
  }
  waiting.value = false;
}
watch(letter,value=>{
  if (value) {
    dialog.value?.close();
    reply();
  }
},{immediate:true});
watch(()=>props.room.invitation,value=>{
  if (value && !host.value && !props.me.sent && !finale.value && !dialog.value?.open) {
    emit('notify','主持人邀请你写信，点击「跨越时空的家书」即可参与');
  }
});
watch(finale,done=>{
  if (!done) return;
  dialog.value?.close();
  role.value = '';

});
watch([finale,busy],([done,working])=>{
  if (!done || working || !props.room.transcript?.length || state.value.notesRequested) return;
  state.value.notesRequested = true;
  query('整理课堂笔记',false,'notes');
},{immediate:true});
const count = i=>Object.values(props.room.poll.votes).filter(v=>v===i).length;
const prompts = ['30 秒讲解','1 分钟深度讲解','课堂讨论问题'];
const shared = computed(()=>props.room.card && props.now-props.room.card.at<18000);
const caption = computed(()=>props.room.caption && props.now-props.room.caption.at<10000);
defineExpose({talk,read,receive,letter,listening,stop,viewCard,memory});
</script>
<template>
  <section ref="box" class="guide">
    <Teleport to="#stage-actions">
      <StageStudio ref="studio" :room="room" :me="me" :node="node" :time="finale?watched:time" :seat="seat" :state="state" :ask="ask" :send="send" @save="emit('save')"/>
      <div class="flow stage-actions">
        <button v-if="host && !finale" class="featured" @click="studio.open('director')">AI 导播台</button>
        <button v-if="host && !finale" :disabled="openingMic" :class="{red:room.mic}" @click="mic">{{openingMic?'正在开启麦克风…':room.mic?'结束讲述':'开始语音讲述'}}</button>
        <button v-else-if="room.mic" :class="{red:listening}" @click="listen">{{listening?'停止收听':'收听主持人'}}</button>
        <button @click="studio.open('round')">时空圆桌</button>
        <button v-if="!finale" :disabled="me.sent" @click="read">{{me.sent?'家书已寄出':'跨越时空的家书'}}</button>
        <button v-else class="featured" @click="studio.open('memory')">观演回忆录</button>
      </div>
    </Teleport>
    <article v-if="room.poll && !role">
      {{cues[room.poll.node].title}}最打动你的是？
      <div class="flow"><button v-for="(v,i) in ['旋律','人物']" :key="v" :class="{red:room.poll.votes[me.id]===i}" :disabled="finale" @click="send('vote',i)">{{v}} · {{count(i)}}</button></div>
    </article>
    <div class="heading">{{role ? role+' · AI 剧中人物演绎' : 'AI 艺术导赏员'}}<small v-if="busy" role="status">正在生成…</small><button v-if="role" @click="talk('')">返回导赏</button></div>
    <template v-if="role"><small>依据剧本设定的文学想象 · {{finale?'完整剧情':'随演出解锁记忆'}}</small></template>
    <template v-else>
      <div class="sources" aria-label="导赏依据">
        <button v-for="(label,key) in sources" :key="key" :aria-pressed="source===key" @click="source=key">{{label}}</button>
      </div>
      <article :key="node"><b>{{finale?'谢幕回顾':cues[node].title+'　'+time}}</b>
        <p v-if="source==='video'">{{notes[node]}}</p>
        <p v-else>{{source==='script'?'按曲名检索 43 页观众整理稿，可能包含后续剧情。':'分别查阅现场字幕与剧本整理稿，对照两版差异。'}}</p>
      </article>
      <article v-if="host && room.mic">
        <b>主持人导赏助手</b>
        <p>{{cues[node].quiet?'从家常细节讲到普通青年的牵挂。你想寄给他们哪一件今天的小事？建议邀请大家写信。':'请大家听一听声部的变化。哪一个瞬间最打动你？建议发起投票。'}}</p>
        <div class="flow"><button @click="recognize()">{{recording?'暂停字幕':'开启字幕'}}</button><label><input type="checkbox" v-model="bilingual"> 中英双语</label>
          <button v-for="(p,i) in prompts" :key="p" :disabled="busy" @click="query(p,false,['short','long','discuss'][i])">{{p}}</button>
          <button @click="send('poll')">发起投票</button><button @click="send('inviteLetter')">邀请写信</button><button @click="send('card',notes[node])">推送导赏卡</button>
        </div>
      </article>
      <details v-if="room.transcript?.length"><summary>讲解回顾</summary><p v-for="(line,i) in room.transcript" :key="i">{{line}}</p><button :disabled="busy" @click="query('整理课堂笔记',false,'notes')">整理课堂笔记</button></details>
      <div class="flow"><button v-for="q in questions" :key="q" :disabled="busy" @click="query(q)">{{q}}</button></div>
    </template>
    <article class="answer" v-for="(item,i) in chat" :key="i"><b>我 · {{item.question}}</b><small v-if="item.local"> · 本地参考资料</small><p>{{item.text}}</p>
      <small v-if="item.source">{{sources[item.source]}} · {{cues[item.node]?.title}}</small>
      <small v-if="item.pages?.length">　剧本整理稿检索页 · {{item.pages.join('、')}}</small>
      <div v-if="!item.failed" class="flow">
        <button v-if="!room.mic" @click="speak(item.text)">朗读</button>
        <button v-if="host && !finale" @click="send('card',{question:item.question, text:item.text,source:item.source})">分享给全场</button>
      </div>
    </article>
    <form @submit.prevent="query(question)"><input v-model="question" maxlength="300" :placeholder="busy?'正在思考…':'写下你的问题'"><button :disabled="busy || !question.trim()">提问</button></form>
    <button v-if="speaking" @click="stopSpeech">停止朗读</button>
    <button v-else-if="!room.mic" :disabled="busy" @click="recognize(text=>query(text,true))">{{recording?'取消录音':'语音提问'}}</button>
    <Teleport to="#stage-effects">
      <div v-if="room.letters && !finale && room.mode==='video' && ((seconds>=287 && seconds<442) || now-room.lastLetter<8000)" class="range" :style="{'--light':Math.min(1,Math.max(0,(seconds-287)/115))}">
        <small>已寄出 {{room.letters}} 封家书</small>
        <span v-for="i in room.letters" :key="i" :style="{left:3+i*37%94+'%',bottom:12+Math.abs(Math.sin((i*37%94)/16))*22+'%'}"><i>✉</i>✦</span>
      </div>
      <div v-if="caption" class="caption" aria-live="polite">{{room.caption.text}}<br>{{room.caption.english}}</div>
      <button v-if="shared" class="badge" @click="viewCard(room.card)">查看导赏卡</button>
      <dialog ref="cardDialog" class="letter shared-card" aria-label="主持人分享的导赏卡" @close="selectedCard=null">
        <template v-if="selectedCard">
          <div class="flow">
            <h2>主持人分享 · 导赏卡</h2>
            <button @click="cardDialog.close()">关闭</button>
          </div>
          <div class="card-content">
            <small v-if="selectedCard.source">导赏依据 · {{sources[selectedCard.source]}}</small>
            <strong v-if="selectedCard.question">问 · {{selectedCard.question}}</strong>
            <p>{{selectedCard.text}}</p>
          </div>
          <button v-if="!room.mic" @click="speaking ? stopSpeech() : speak([selectedCard.question,selectedCard.text].filter(Boolean).join('\n'))">{{speaking?'停止朗读':'朗读'}}</button>
        </template>
      </dialog>
      <dialog ref="dialog" class="letter">
        <button class="seal" @click="dialog.close()">合上</button>
        <template v-if="finale"><h2>一封来自远方的回信</h2>
          <p>{{state.reply || (waiting?'回信正在路上…':failure)}}</p>
          <small v-if="state.reply">{{state.localReply?'本地回信模板 · 文学想象':'AI 根据音乐剧人物设定生成的艺术化回信'}}</small>
          <button v-else-if="!waiting" @click="reply">重新获取回信</button>
        </template>
        <template v-else><h2>一封跨越时空的家书</h2>
          <p>如果这封信能够穿越七十多年的岁月，你最想告诉他们什么？</p>
          <div class="flow"><button v-for="(t,i) in topics" :key="t" :class="{red:i===topic}" @click="topic=i;hint=''">{{t}}</button></div>
          <p v-if="hint">{{hint}}</p>
          <textarea v-model="draft" maxlength="400" placeholder="李二狗，你好……" aria-label="家书正文"></textarea>
          <div class="flow"><button @click="inspire">给我一点灵感</button><small>{{draft.length}} / 400</small><button class="red" :disabled="!draft.trim()" @click="post">寄出家书</button></div>
        </template>
      </dialog>
    </Teleport>
  </section>
</template>
<style scoped>
.guide{max-height:48vh;overflow:auto;scrollbar-width:thin;font-size:.93em;overflow-wrap:anywhere;padding-right:.3em;scrollbar-color:var(--gold) transparent}
.guide>*+*,.letter>*+*{margin-top:.85em}
.heading,b{color:var(--gold);font-weight:500}
.sources{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-radius:7px;background:#1f100c;padding:3px}
.sources button{font-size:clamp(12px,.94vw,16px);min-height:38px;padding:.3em 0;border-color:transparent}
.sources [aria-pressed=true]{color:#ffe0a6;border-color:#c59158;background:#673323}
.heading{position:sticky;top:0;z-index:1;background:#351b13;padding:.4em;display:flex;align-items:center;justify-content:space-between}
.flow,form{display:flex;align-items:center;gap:.45em;flex-wrap:wrap}
.stage-actions{justify-content:center;padding:.65em;border-top:1px solid var(--line);color:var(--gold);font-size:clamp(14px,1vw,18px)}
button{font:inherit;color:inherit;font-size:.92em;border:1px solid #d3a26c77;padding:.28em .68em;border-radius:5px;transition:background .24s,transform .24s}
button:hover{background:#d3a26c22;transform:translateY(-1px)}button:disabled{opacity:.55}
.red{background:#8e2919;color:#ffedcc}
.stage-actions button{min-height:40px;padding:.4em 1em;font-size:1em}
.stage-actions .featured{background:linear-gradient(#f7d99d,#dca058);color:#441b10;border-color:#ffe0a2;font-weight:600}
@container (max-width:570px){.stage-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.stage-actions button{padding:.35em .1em}.stage-actions button:last-child:nth-child(odd){grid-column:1/-1}}
article{border-left:2px solid #c88949;padding:.45em .8em;background:#ecb6740e}
p{white-space:pre-wrap;margin:.35em 0;line-height:1.8}
form input{flex:1;min-width:0;background:#24100c;color:inherit;border:1px solid var(--line);padding:.4em;border-radius:4px}
.letter{width:min(560px,93vw);max-height:90dvh;margin:auto;padding:clamp(18px,4vw,42px);font:inherit;color:#492312;border:1px solid #c89c60;background:linear-gradient(#f6e2b8ee,#eed2a5ef),url('/assets/ergou/late/blank_lined_paper.webp') center/cover;box-shadow:inset 0 0 48px #97552438,0 16px 80px #15070077;overflow-wrap:anywhere}
.letter::backdrop{background:#100602ae;backdrop-filter:blur(4px)}
.letter h2{margin:0 0 .7em;color:#862518;font:1.38em var(--font-display)}
.shared-card h2{margin:0 auto 0 0;font-size:1.2em}
.card-content{max-height:55dvh;overflow:auto;overscroll-behavior:contain;border-block:1px solid #976c3c66;padding-block:.85em;margin:.9em 0}
.card-content strong{color:#862518;line-height:1.6}
.letter button{border-color:#8d522e66}.seal{float:right;margin-left:.5em}.letter .red:last-child{margin-left:auto}
textarea{display:block;width:100%;height:9em;resize:vertical;border:none;background:repeating-linear-gradient(transparent 0 calc(2em - 1px),#81421845 calc(2em - 1px) 2em);color:inherit;font:inherit;line-height:2em}
.range,.caption,.badge{position:absolute;z-index:6;pointer-events:none}
.range{inset:0;overflow:hidden;color:#ffdc80;text-shadow:0 0 9px gold}
.range:before{content:'';position:absolute;inset:40% 0 0;background:url('/assets/ergou/late/mountain_ink.webp') center/100% 100%;opacity:calc(.42 * var(--light));mask-image:linear-gradient(transparent,black)}
.range small{position:absolute;left:1em;top:1em;letter-spacing:.12em;text-shadow:0 1px 4px #150700}.range span{position:absolute}.range i{position:absolute;opacity:0}
.caption{bottom:20%;left:50%;transform:translateX(-50%);width:max-content;max-width:90%;padding:.4em .9em;background:#130a06db;text-align:center;color:white;overflow-wrap:anywhere}
.badge{right:1em;top:1em;background:#391911;pointer-events:auto}
@media(prefers-reduced-motion:no-preference){
.letter[open]{animation:unfold .75s cubic-bezier(.18,.82,.21,1)}.letter::backdrop,article{animation:appear .55s ease-out}
.range span{animation:rise 2s ease-out,glow 3s 2s infinite alternate}.range i{animation:fade 2s}
@keyframes unfold{from{opacity:0;transform:perspective(800px) rotateX(-32deg) scaleY(.18)}}
@keyframes appear{from{opacity:0}}
@keyframes rise{from{transform:translateY(18vh) scale(2);color:transparent;text-shadow:none}}
@keyframes fade{from{opacity:1;color:#ffe3a9}to{opacity:0;transform:rotate(-35deg)}}
@keyframes glow{to{opacity:.45;transform:scale(.8)}}}
</style>
