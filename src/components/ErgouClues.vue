<script setup>
import { onMounted, ref } from 'vue';
import { clues } from '../ergouGuide';

const props = defineProps({ revealed: { type: Array, required: true } });
const emit = defineEmits(['reveal']);
const masks = ref([]);
let stroke;

function paint(canvas) {
  if (!canvas) return;
  const context = canvas.getContext('2d');
  context.fillStyle = '#aa8661';
  context.fillRect(0, 0, 180, 40);
  for (let i = 0; i < 620; i++) {
    context.fillStyle = i % 3 ? '#ead0a94b' : '#68492850';
    context.fillRect((i * 37 + i % 13 * 7) % 180, (i * 71 + i % 17) % 40, 1 + i % 4, .5 + (i % 3) * .25);
  }
}
onMounted(() => masks.value.forEach(paint));

function point(event) {
  const bounds = event.currentTarget.getBoundingClientRect();
  return [
    (event.clientX - bounds.left) * 180 / bounds.width,
    (event.clientY - bounds.top) * 40 / bounds.height,
  ];
}

function erase(index, x, y) {
  const context = masks.value[index].getContext('2d');
  context.save();
  context.globalCompositeOperation = 'destination-out';
  context.lineWidth = 22;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(stroke.x, stroke.y);
  context.lineTo(x + .05, y);
  context.stroke();
  context.restore();
  stroke.cells.add(Math.max(0, Math.min(8, Math.floor(x / 20))));
}

function start(event, index) {
  if (!event.isPrimary || event.button !== 0 || props.revealed.includes(index)) return;
  const [x, y] = point(event);
  stroke = { id: event.pointerId, index, x, y, cells: new Set() };
  event.currentTarget.setPointerCapture(event.pointerId);
  erase(index, x, y);
}

function move(event, index) {
  if (stroke?.id !== event.pointerId || props.revealed.includes(index)) return;
  const [x, y] = point(event);
  const startX = Math.floor(Math.min(x, stroke.x) / 20);
  const endX = Math.floor(Math.max(x, stroke.x) / 20);
  for (let cell = Math.max(0, startX); cell <= Math.min(8, endX); cell++) stroke.cells.add(cell);
  erase(index, x, y);
  stroke.x = x;
  stroke.y = y;
  if (stroke.cells.size >= 5) emit('reveal', index);
}

function end(event) {
  if (stroke?.id !== event.pointerId) return;
  if (event.type === 'pointerup' && stroke.cells.size <= 1) emit('reveal', stroke.index);
  stroke = null;
}
</script>

<template>
  <div class="ergou-scraps">
    <button v-for="(clue, index) in clues" :key="clue.key" type="button" class="ergou-scrap"
      :aria-label="revealed.includes(index) ? clue.key + ' ' + clue.value : '擦拭' + clue.key"
      :data-revealed="revealed.includes(index)" @pointerdown="start($event, index)"
      @pointermove="move($event, index)" @pointerup="end" @pointercancel="end" @lostpointercapture="end"
      @click="event => { if (!event.detail) emit('reveal', index) }">
      <span>{{ clue.key }}</span><strong>{{ clue.value }}</strong>
      <canvas :ref="canvas => { masks[index] = canvas }" width="180" height="40" aria-hidden="true"></canvas>
    </button>
  </div>
</template>

<style scoped>
.ergou-scraps { display: grid; gap: clamp(4px, .8vw, 8px); width: 100%; }
.ergou-scrap {
  position: relative;
  overflow: hidden;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 5px;
  min-height: clamp(23px, 3.3vw, 39px);
  padding: 4px 7px;
  background:
    radial-gradient(ellipse at 1% 90%, #7940208a, transparent 39%),
    radial-gradient(ellipse at 100% 14%, #71401e7e, transparent 29%),
    #dfb77f url('/assets/ergou/paper-fibers.webp') center / 108% 128%;
  color: #3c2316;
  clip-path: var(--torn-paper);
  box-shadow: inset 0 0 5px 1px #624322a8, inset 0 0 9px 3px #9a65377a;
  touch-action: none;
  cursor: grab;
  font-size: clamp(10px, 1.2vw, 15px);
  white-space: nowrap;
}
.ergou-scrap:active { cursor: grabbing; }
.ergou-scrap:focus-visible { box-shadow: inset 0 0 0 2px #713914, inset 0 0 6px #70401b; }
.ergou-scrap strong { font-family: var(--ergou-serif); }
.ergou-scrap canvas { position: absolute; inset: 0; width: 100%; height: 100%; transition: opacity .5s; pointer-events: none; }
.ergou-scrap[data-revealed="true"] canvas { opacity: 0; }
</style>
