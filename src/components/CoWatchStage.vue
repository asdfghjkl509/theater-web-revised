<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { seatLabel } from '../seatData';
import { readWatchSeats, rememberWatchSeat } from '../watchSeats';

const props = defineProps({ venue: String });
const host = ref(null);
const status = ref('loading');
const seatId = ref('');
const seats = ref([]);
const grand = computed(() => props.venue === 'grand');
let hall;
let disposed = false;

function chooseSeat(id, remember = true) {
  if (!seats.value.some(seat => seat.id === id)) return;
  if (grand.value) hall.chooseWatchSeat(id);
  else hall.choose(id, { instant: true });
  seatId.value = id;
  if (remember) rememberWatchSeat(props.venue, id);
}

async function load() {
  status.value = 'loading';
  const target = host.value;
  const ui = { reduced: true, context: {} };
  try {
    if (grand.value) {
      const { createTheater } = await import('../theater');
      if (disposed) return;
      hall = await createTheater(target, ui, { watchRoom: true });
    } else {
      const { createShopHall } = await import('../shop3d');
      if (disposed) return;
      hall = await createShopHall(target, ui);
    }
    if (disposed) { hall?.dispose(); return; }
    seats.value = hall.seats;
    const savedSeat = readWatchSeats()[props.venue];
    if (seats.value.some(seat => seat.id === savedSeat)) chooseSeat(savedSeat, false);
    else if (!grand.value) hall.choose('A-1-5', { instant: true });
    status.value = 'ready';
  } catch {
    status.value = 'error';
  }
}
onMounted(load);
onUnmounted(() => { disposed = true; hall?.dispose(); });
</script>

<template>
  <div ref="host" class="cw-3d" :data-ready="status === 'ready'" role="region" aria-label="可拖动的三维剧场"></div>
  <div class="cw-stage-hint" aria-live="polite">
    <span v-if="status === 'loading'">正在加载剧场…</span>
    <button v-else-if="status === 'error'" class="stage-button" type="button" @click="load">剧场加载失败，重试</button>
    <template v-else>
      <select aria-label="我的座位" :value="seatId" @change="chooseSeat($event.target.value)">
        <option disabled value="">选择我的座位</option>
        <option v-for="seat in seats" :key="seat.id" :value="seat.id">{{ grand ? seat.label : seatLabel(seat) }}</option>
      </select>
      <span>拖动环看</span>
    </template>
  </div>
</template>

<style scoped>
.cw-3d { position:absolute; inset:0; z-index:-2; touch-action:none; }
.cw-stage-hint { position:absolute; top:14px; right:14px; display:flex; flex-wrap:wrap; align-items:center; gap:8px; max-width:calc(100% - 28px); padding:4px 10px; border:1px solid var(--line); border-radius:7px; background:#14101390; backdrop-filter:blur(12px); font-size:12px; }
.cw-stage-hint select { max-width:min(225px, 53vw); color:inherit; background:#211b17; border:1px solid var(--line); border-radius:4px; padding:3px 5px; }
</style>
