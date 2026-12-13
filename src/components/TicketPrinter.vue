<script setup>
import { ref, watch, onMounted } from 'vue';
import { makeTicket, makeLetter } from '../ergouTicket';
const props = defineProps(['record']);
const emit = defineEmits(['close']);
const dialog = ref();
const vertical = ref(matchMedia('(max-width: 700px)').matches);
const image = ref('');
const back = ref(false);
const reverse = ref('');
function flip() {
  if (!reverse.value) {
    reverse.value = makeLetter(props.record);
  }
  back.value = !back.value;
  dialog.value.querySelector('img').animate([{rotate:'y 88deg'},{rotate:'y 0deg'}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 420});
}
const phase = ref('loading');
const drag = ref(0);
let start;
async function print() {
  back.value = false;
  phase.value = 'loading';
  drag.value = 0;
  try {
    image.value = await makeTicket(props.record,vertical.value);
    phase.value = 'feeding';
  } catch { phase.value = 'error'; }
}
function begin(e) {
  if (phase.value !== 'ready') return;
  start = e.clientY;
  e.currentTarget.setPointerCapture(e.pointerId);
}
function pull(e) {
  if (start !== undefined) drag.value = Math.max(0,Math.min(86,e.clientY-start));
}
function finish() {
  if (start === undefined) return;
  if (drag.value >= 36 || drag.value < 4) phase.value = 'taken';
  start = undefined;
  drag.value = 0;
}
watch(vertical,print);
onMounted(() => { dialog.value.showModal(); print(); });
</script>
<template>
  <dialog ref="dialog" @close="emit('close')" aria-label="纪念票打印机">
    <h2>山河有声 · 纪念票</h2>
    <div class="slot"></div>
    <div class="output" :class="phase">
      <img v-if="phase!=='loading' && phase!=='error'" :src="back ? reverse : image" draggable="false" alt="个人纪念票根" :style="{translate:'0 '+drag+'px'}"
        @animationend="phase==='feeding' && (phase='ready')" @pointerdown="begin" @pointermove="pull" @pointerup="finish" @pointercancel="start=undefined;drag=0">
    </div>
    <p>{{ record.name }} · {{ record.seat }} · 共赏 {{ record.count }} 人 · {{ record.time }}</p>
    <p>{{ record.note }}</p>
    <div class="row">
      <button v-if="phase==='error'" @click="print">重新打印</button>
      <button v-else-if="phase!=='taken'" :disabled="phase!=='ready'" @click="phase='taken'">{{ phase==='ready'?'向下抽取票根':'正在打印…' }}</button>
      <a v-else :href="back ? reverse : image" :download="'寻找李二狗-'+record.serial+(back?'-家书':'')+'.png'">下载{{back?'家书':'票根'}}</a>
      <button v-if="record.letter && phase==='taken'" @click="flip">{{back?'翻回正面':'翻看家书'}}</button>
      <button :disabled="phase==='feeding'||phase==='loading'" @click="vertical=!vertical">{{ vertical?'横版':'竖版' }}</button>
      <button @click="dialog.close()">合上</button>
    </div>
  </dialog>
</template>
<style scoped>
dialog{background:radial-gradient(ellipse at top,#672812,#200a05);color:#ffdca5;border:1px solid #cd9554;border-radius:12px;width:min(790px,96vw);text-align:center;padding:1.2em;max-height:96svh}
@media(prefers-reduced-motion:no-preference){
  dialog[open]{animation:open-printer .4s cubic-bezier(.2,.85,.25,1.12);transition:border-color .3s,box-shadow .3s}
  dialog[open]:hover{border-color:#ffdb91;box-shadow:0 14px 48px #17080480}
  dialog[open]::backdrop{animation:dim .32s ease}
}
@keyframes open-printer{from{opacity:0;transform:translateY(20px) scale(.96)}}
@keyframes dim{from{opacity:0}}
dialog::backdrop{background:#100401ce;backdrop-filter:blur(7px)}
h2{font:1.6em var(--font-display);margin:0 0 .55em}
.slot{height:13px;border-radius:8px;background:#100400;box-shadow:0 2px 2px #e0a961,0 -3px 4px #000}
.output{overflow:hidden;padding:0 3% 30px;margin-top:-5px;perspective:900px}
img{max-height:54svh;margin:auto;touch-action:none;transform-origin:top;user-select:none;filter:drop-shadow(0 6px 6px #0007)}
.feeding img{animation:feed 1.65s steps(32,end) both}
.ready img{transform:translateY(-5%);cursor:grab}
.taken img{animation:tear .7s both}
@keyframes feed{from{transform:translateY(-102%)}to{transform:translateY(-5%)}}
@keyframes tear{0%{transform:translateY(-5%)}45%{transform:translateY(25px) rotateZ(-2deg) rotateX(-9deg)}100%{transform:translateY(10px)}}
p{margin:0 auto .6em;font-size:.95em}
.row{display:flex;justify-content:center;gap:.5em;flex-wrap:wrap}
button,a{border:1px solid #d69857;border-radius:24px;padding:.4em 1em;color:inherit;transition:scale .3s cubic-bezier(.2,1.8,.4,1),background .25s}
button:hover,a:hover{background:#9d3e1f}button:active,a:active{scale:.91}button:disabled{opacity:.6}
@media(prefers-reduced-motion:reduce){.feeding img,.taken img{animation-duration:1ms}}
</style>
