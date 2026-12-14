<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { people } from '../ergouIntro.json';
import { cues } from '../ergouScore';
import { notes } from '../stageNotes';
import MemoryPages from './MemoryPages.vue';

const props = defineProps(['room','me','node','time','state','ask','send','seat','reflection']);
const emit = defineEmits(['save']);
const dialog = ref();
const mode = ref('');
const titles = {director:'AI 智能导播台',round:'时空圆桌',memory:'观演回忆录'};
const host = computed(()=>props.room.host===props.me.id);
const online = computed(()=>props.room.members.filter(m=>!m.expires));
const reactions = computed(()=>online.value.filter(m=>m.votes[props.node]).length);
const prompt = ref('30 秒讲解');
const audience = ref('普通观众');
const director = ref();
const cast = ref(['常卫国','李二狗','秀儿']);
const topic = ref('');
const conversation = ref();
const pending = ref('');
const error = ref('');
const rounds = computed(()=>props.state.rounds || []);
const questions = computed(()=>{
  const list = [];
  for (const id of ['guide',...people.items.map(p=>p.name)]) {
    for (const item of props.state[id] || []) {
      if (!item.failed) list.push({to:id==='guide'?'导赏员':id,question:item.question});
    }
  }
  for (const item of rounds.value) list.push({to:'时空圆桌',question:item.question});
  return list;
});
const summary = computed(()=>props.reflection && props.state.summaryReflection===props.reflection ? props.state.summary : "");
const memory = computed(()=>({
  name:props.me.name, seat:props.seat, time:props.time,
  date:new Date(props.room.ended || Date.now()).toLocaleDateString('zh-CN'),
  reactions:Object.entries(props.me.votes).map(([i,mood])=>({title:cues[i].title,mood})),
  questions:questions.value, rounds:rounds.value, letter:props.me.sent ? props.state.letter : '',
  reply:props.state.reply, summary:summary.value, note:props.reflection,
}));
function open(view) {
  error.value='';
  mode.value=view;
  dialog.value.showModal();
  nextTick(scrollConversation);
}
function scrollConversation() {
  const el=conversation.value;
  if (el) el.scrollTop=el.scrollHeight;
}
watch(()=>props.room.phase,()=>dialog.value?.close());
watch(host,active=>{ if (!active && mode.value==='director') dialog.value?.close(); });
function choose(name) {
  if (cast.value.includes(name)) cast.value=cast.value.filter(n=>n!==name);
  else if (cast.value.length<4) cast.value.push(name);
}
async function generate() {
  if (pending.value) return;
  const view=mode.value;
  const index=props.node;
  const question=topic.value.trim();
  pending.value=view;
  error.value='';
  try {
    let result;
    if (view==='director') {
      const task=prompt.value+' · '+audience.value;
      result=await props.ask(view,task);
      if (!result.failed) director.value={...result,task,index};
    } else if (view==='round') {
      if (!question || cast.value.length<2) return;
      const previousQuestions=rounds.value.slice(-2).map(item=>item.question);
      result=await props.ask(view,question,[...cast.value],JSON.stringify(previousQuestions));
      if (result.turns) {
        props.state.rounds=[...rounds.value,{question,turns:result.turns}].slice(-30);
        topic.value='';
        await nextTick();
        scrollConversation();
      }
    } else {
      const reflection=props.reflection;
      if (!reflection) return;
      const topics=questions.value.slice(-5).map(q=>q.to+' · '+q.question.slice(0,150));
      result=await props.ask(view,topics.join('；'),'','',reflection);
      if (!result.failed) {
        props.state.summary=result.text;
        props.state.summaryReflection=reflection;
      }
    }
    if (result.failed && view===mode.value) error.value=result.text;
  } finally { pending.value=''; }
}
defineExpose({open,memory});
</script>

<template>
  <dialog ref="dialog" class="studio" :class="mode" :aria-label="titles[mode]" @click.self="dialog.close()">
    <div v-if="mode" class="folio">
      <div class="cover">
        <div><small>寻找李二狗　/　{{mode==='director'?'主持人专属':mode==='round'?'剧本角色演绎':'个人档案'}}</small>
          <h2>{{titles[mode]}}</h2></div>
        <button class="close" aria-label="关闭面板" @click="dialog.close()">×</button>
      </div>
      <template v-if="mode==='director' && host">
        <div class="scroll">
          <div class="metrics"><div><b>{{online.length}}</b> 在线观众</div><div><b>{{reactions}}</b> 本段反馈</div><div><b>{{room.letters || 0}}</b> 已寄家书</div></div>
          <div class="cue"><b>{{cues[node].title}}</b><time>{{time}}</time><span v-if="cues[node+1]">下一段 · {{cues[node+1].title}}</span></div>
          <p>{{notes[node]}}</p>
          <div class="line"><label>听众 <select v-model="audience" :disabled="!!pending"><option v-for="s in ['普通观众','小学生','中学生','大学生','音乐专业学生']" :key="s">{{s}}</option></select></label>
            <select v-model="prompt" aria-label="导播任务" :disabled="!!pending"><option v-for="s in ['30 秒讲解','1 分钟深度讲解','课堂讨论问题','互动时机建议']" :key="s">{{s}}</option></select>
            <button class="primary" :disabled="!!pending" @click="generate">{{pending==='director'?'撰写中…':'生成提词'}}</button></div>
          <article v-if="director" class="script"><small>{{cues[director.index].title}} · {{director.task}}</small>
            <p>{{director.text}}</p>
            <button @click="send('card',{text:director.text,question:cues[director.index].title+' · '+director.task});dialog.close()">分享给全场</button>
          </article>
        </div>
        <div class="bar"><button @click="send('poll');dialog.close()">发起投票</button><button @click="send('inviteLetter');dialog.close()">邀请写信</button><button @click="send('card',notes[node]);dialog.close()">推送导赏卡</button></div>
      </template>
      <template v-else-if="mode==='round'">
        <div class="scroll" ref="conversation">
          <details :open="!rounds.length"><summary>选择 2–4 位角色　{{cast.length}} / 4</summary>
            <div class="cast"><button v-for="person in people.items" :key="person.name" :aria-pressed="cast.includes(person.name)" :disabled="!!pending || (cast.length===4 && !cast.includes(person.name))" @click="choose(person.name)">{{person.name.split('（')[0]}}</button></div>
          </details>
          <div v-if="!rounds.length" class="ideas"><small>从一个问题开始</small>
            <button v-for="q in ['如果能来今天的校园，你们想做什么？','你们记忆里的故乡是什么样子？']" :key="q" @click="topic=q">{{q}}　↗</button>
          </div>
          <article v-for="(item,i) in rounds" :key="i"><h3>{{item.question}}</h3>
            <div v-for="turn in item.turns" :key="turn.name" class="speech"><b>{{turn.name.split('（')[0]}}</b><p>{{turn.text}}</p></div>
          </article>
        </div>
        <form class="bar" @submit.prevent="generate">
          <small>{{cast.map(n=>n.split('（')[0]).join(' · ') || '请选择角色'}}　</small>
          <input v-model="topic" maxlength="300" :disabled="!!pending" placeholder="想问他们什么？" aria-label="圆桌问题">
          <button class="primary" :disabled="!!pending || cast.length<2 || !topic.trim()">{{pending==='round'?'回应中…':rounds.length?'继续追问':'开始对话'}}</button>
        </form>
      </template>
      <template v-else-if="mode==='memory'">
        <div class="scroll"><MemoryPages :memory="memory" /></div>
        <div class="bar"><small v-if="!reflection" class="memory-hint">写下观演感悟后即可生成 AI 后记。</small><button :disabled="!!pending || !reflection" @click="generate">{{pending==='memory'?'执笔中…':summary?'重写 AI 后记':'生成 AI 后记'}}</button>
          <button class="primary" :disabled="!!pending" @click="dialog.close();emit('save')">存入票夹</button></div>
      </template>
      <p v-if="error" role="alert">{{error}}</p>
    </div>
  </dialog>
</template>
<style scoped>
.studio{--poster:url('/assets/ergou/director.jpg');--ink:#ffebcd;--gilt:#efc384;--rule:#ddad704d;--pad:clamp(16px,4vw,32px);width:min(650px,94vw);margin:auto;padding:0;border:1px solid #d5a060;border-radius:14px;overflow:hidden;background:linear-gradient(125deg,#391d19,#211110);color:var(--ink);box-shadow:0 20px 100px #110300aa;font:16px/1.65 var(--font-display)}
.studio::backdrop{background:#100706c9;backdrop-filter:blur(6px)}
.round{--poster:url('/assets/ergou/round.jpg')}
.memory{--poster:url('/assets/ergou/memory.jpg');--ink:#57281b;--gilt:#892d19;--rule:#98533155;background:linear-gradient(120deg,#fff1d2,#edd4ac)}
.folio{display:flex;flex-direction:column;max-height:90dvh;overflow-wrap:anywhere}
.cover{position:relative;display:flex;align-items:end;flex:none;height:clamp(104px,19vh,162px);background:linear-gradient(90deg,#1d0c0afc,#210d0cba 34%,transparent 80%),var(--poster) right 48% / 78% auto no-repeat,#211110;padding:16px var(--pad);color:#ffebc4;border-bottom:1px solid #ae7244}
.director .cover{background-position:center,10% 64%;background-size:100% 100%,165% auto}
.memory .cover{background-position:center,right 65%}
.cover small{color:#f3c78d;letter-spacing:.14em;font-size:13px}
h2{font-size:clamp(24px,5vw,34px);line-height:1.45;letter-spacing:.1em;margin:4px 0 0;font-weight:500}
.studio button,select,input{font:inherit;font-size:15px;line-height:1.45;color:inherit;background:#f6cb8b0a;border:1px solid var(--rule);border-radius:7px;min-height:42px;padding:7px 14px;transition:background .22s,border-color .22s}
.studio button:enabled:hover,button[aria-pressed=true]{border-color:var(--gilt);background:#ce965027;color:var(--gilt)}
.studio button:disabled{opacity:.5}
.studio .close{position:absolute;top:14px;right:14px;border-radius:50%;font:25px/1 Arial;width:40px;min-height:40px;padding:0;background:#190908b3;border-color:#ffe0a87a}
.memory-hint{flex-basis:100%}
.scroll{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:20px var(--pad);scrollbar-color:#ad784d88 transparent}
.bar,.line,.cue,.metrics{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.metrics{display:grid;grid-template-columns:repeat(3,1fr);padding-bottom:16px;border-bottom:1px solid var(--rule);font-size:14px;text-align:center}
.metrics div+div{border-left:1px solid var(--rule)}
.metrics b{font:28px Georgia;color:var(--gilt);vertical-align:middle;margin-right:.25em}
.cue{margin-top:16px;color:var(--gilt)}
.cue span{margin-left:auto;font-size:14px}
time{font:15px Georgia}
.line{margin-top:18px;justify-content:space-between}
select{background:#331b15;padding-inline:8px}
.bar{flex:none;padding:15px var(--pad);border-top:1px solid var(--rule);justify-content:center}
.bar button{flex:1;white-space:nowrap}
form.bar small{width:100%;line-height:1.2}
form.bar button{flex:none}
input{min-width:0;flex:1 1 9em;background:#170c0a}
.studio .primary,.studio .primary:enabled:hover{color:#fff3db;background:linear-gradient(#b54428,#872416);border-color:#d2764f}
article{margin-top:18px;padding-top:14px;border-top:1px solid var(--rule)}
.script button{display:block;margin-top:10px}
p{margin:8px 0;white-space:pre-wrap}
small,summary,h3,.speech b{color:var(--gilt)}
summary{cursor:pointer}
.cast{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin:12px 0}
.cast button{padding:5px 0}
.cast button[aria-pressed=true]{color:#36150c;background:#f2ce90;border-color:#ffe7bd}
.ideas{display:grid;gap:8px;margin-top:22px}
.ideas button{text-align:left}
h3{margin:0 0 14px;font-size:1.05em}
.speech{display:grid;grid-template-columns:4em 1fr;gap:6px;margin:.7em 0}
.speech p{margin:0}
[role=alert]{padding:0 var(--pad) 8px}
@media(max-width:560px){
 .studio{font-size:15px}.studio button,select,input{font-size:14px;padding-inline:7px}
 .cast{grid-template-columns:repeat(4,1fr)}.metrics b{display:block}.line{gap:7px}.line button{flex:1}.cue span{width:100%}.bar{gap:6px}.cover{height:110px}.metrics{font-size:13px}
 .director .cover{background-position:center,0 63%;background-size:100% 100%,218% auto}
 .cover small{font-size:12px;letter-spacing:.04em}
 .memory .cover{background-position:center,right 78%}
}
@media(prefers-reduced-motion:no-preference){.studio[open],article{animation:reveal .34s ease-out}@keyframes reveal{from{opacity:0;transform:translateY(8px)}}}
</style>
