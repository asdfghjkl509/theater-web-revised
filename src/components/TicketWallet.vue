<script setup>
import { computed, ref, watch } from 'vue';
import MemoryPages from './MemoryPages.vue';

const props = defineProps({ shows: Array });
const ergou = 'finding-li-ergou';
const designs = ['eternal-wave', 'the-message', ergou, 'metamorphosis'];
const collection = props.shows.filter(show => designs.includes(show.id));
const selected = ref(null);
const vertical = ref(false);
const back = ref(false);
const personal = ref('');
const failed = ref(false);

function readTickets() {
  const tickets = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith('ergou-ticket-')) continue;
    try {
      const record = JSON.parse(localStorage.getItem(key));
      if (record?.serial && typeof record.seat === 'string' && typeof record.date === 'string') {
        tickets.push({ ...record, id: ergou });
      }
    } catch { /* Skip damaged entries individually. */ }
  }
  return tickets.sort((a, b) => b.date.localeCompare(a.date));
}

const tickets = readTickets();
const unlocked = new Set(tickets.map(ticket => ticket.id));
const records = computed(() => tickets.filter(ticket => ticket.id === selected.value?.id));
const serial = ref('');
const current = computed(() => records.value.find(ticket => ticket.serial === serial.value));

function inspect(show) {
  selected.value = show;
  vertical.value = matchMedia('(max-width: 700px)').matches;
  serial.value = records.value[0]?.serial;
}

watch(current,()=>{ back.value = false; });
watch([current, vertical, back], async ([record, portrait, reverse], _, onCleanup) => {
  personal.value = '';
  failed.value = false;
  if (!record) return;
  let cancelled = false;
  onCleanup(() => { cancelled = true; });
  try {
    const { makeTicket, makeLetter } = await import('../ergouTicket');
    const image = reverse && record.letter ? makeLetter(record) : await makeTicket(record, portrait);
    if (!cancelled) personal.value = image;
  } catch {
    if (!cancelled) failed.value = true;
  }
});
</script>

<template>
  <section v-if="!selected" class="wallet">
    <p>已点亮 {{ unlocked.size }} / {{ collection.length }} 部 · 完成多人导赏并领取票根后点亮</p>
    <div class="stubs">
      <button v-for="(show, index) in collection" :key="show.id" :class="{ lit: unlocked.has(show.id) }"
        :style="{ '--delay': index * 85 + 'ms' }" @click="inspect(show)">
        <span class="art">
          <img v-if="show.id === ergou" class="double" src="/assets/ergou/tickets.png" alt="">
          <picture v-else>
            <source media="(max-width: 700px)" :srcset="'/assets/tickets/' + show.id + '-vertical.webp'">
            <img :src="'/assets/tickets/' + show.id + '.webp'" alt="">
          </picture>
        </span>
        <span class="label">《{{ show.title }}》<small>{{ unlocked.has(show.id) ? '✦ 已点亮' : '未解锁' }}</small></span>
      </button>
    </div>
  </section>
  <section v-else class="detail">
    <div class="actions">
      <button @click="selected = null">‹ 全部票根</button>
      <button v-if="current?.letter" @click="back = !back">{{back?'翻回正面':'翻看家书'}}</button>
      <button v-if="!back" @click="vertical = !vertical">切换{{ vertical ? '横' : '竖' }}版</button>
      <a v-if="personal" :href="personal" :download="selected.title + '-' + serial + (back?'-家书':'') + '.png'">下载{{back?'家书':'票根'}}</a>
    </div>
    <select v-if="records.length > 1" v-model="serial" aria-label="选择领取记录">
      <option v-for="ticket in records" :key="ticket.serial" :value="ticket.serial">{{ ticket.date }} · {{ ticket.seat }} · {{ ticket.serial }}</option>
    </select>
    <div :key="vertical+String(back)" class="preview" :class="{ reverse:back, portrait: vertical, locked: !current }">
      <img v-if="personal" :src="personal" :alt="selected.title + '纪念票根'">
      <p v-else-if="current">{{ failed ? '票根加载失败，请重新打开' : '正在取出票根…' }}</p>
      <img v-else-if="selected.id === ergou" class="double" src="/assets/ergou/tickets.png" alt="寻找李二狗票根">
      <img v-else :src="'/assets/tickets/' + selected.id + (vertical ? '-vertical' : '') + '.webp'" :alt="selected.title + '票根'">
    </div>
    <template v-if="current">
      <p>{{ current.name }} · {{ current.date }} · {{ current.seat }}</p>
      <p>{{ current.note }}</p>
      <details v-if="current.memory" :key="current.serial" class="archive"><summary>观演回忆录</summary><MemoryPages :memory="current.memory" /></details>
    </template>
    <p v-else>《{{ selected.title }}》未解锁 · {{ selected.id === ergou ? '完成多人导赏后领取' : '多人导赏暂未开放' }}</p>
  </section>
</template>

<style scoped>
.archive{max-height:34dvh;overflow:auto;text-align:left;padding:.8em;border-block:1px solid #96533255}
.archive summary{cursor:pointer;color:var(--wine);font-weight:bold}
.wallet, .detail { color: #71432a; font-size: 14px; }
.stubs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin-top: 20px; }
.stubs button { color: inherit; min-width: 0; animation: draw .55s var(--spring) var(--delay) backwards; }
.art, .preview { display: grid; place-items: center; overflow: hidden; position: relative; aspect-ratio: 2; }
.art { transition: transform .35s var(--spring); }
.stubs button:hover .art { transform: translateY(-4px) rotate(-1deg); }
img { display: block; width: 100%; }
.double { position: absolute; width: 153%; max-width: none; top: -49.5%; left: -50.5%; }
.portrait .double { width: 320%; left: -4.8%; top: -1%; }
.stubs button:not(.lit) img, .locked img { filter: grayscale(1) sepia(.32); opacity: .55; }
.label, .actions { display: flex; align-items: center; gap: 8px; }
.label { justify-content: space-between; font: bold 17px var(--font-display); margin-top: 6px; }
small { font: 13px system-ui; }
.lit small { color: #a12716; font-weight: bold; }
.lit img { animation: illuminate 1s .35s both; }
.lit .art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(110deg, transparent 35%, #fff3b68c, transparent 65%); animation: sweep 1.2s .6s both; }
.detail { text-align: center; overflow-wrap: anywhere; }
.actions { flex-wrap: wrap; margin-bottom: 12px; }
.actions button, .actions a, select { border: 1px solid #96533266; border-radius: 20px; padding: 7px 12px; color: var(--wine); max-width: 100%; }
.preview { width: min(100%, 105svh); margin: 16px auto; animation: draw .45s var(--spring); }
.preview.portrait { width: min(100%, 27svh); aspect-ratio: auto; }
.preview.portrait:has(.double) { aspect-ratio: 480 / 994; }
@keyframes draw { from { opacity: 0; transform: translateY(24px) rotate(-3deg); } }
@keyframes illuminate { from { filter: grayscale(1) brightness(.65); } to { filter: drop-shadow(0 2px 6px #d99444aa); } }
@keyframes sweep { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
@media (max-width: 700px) {
  .wallet, .detail { font-size: 13px; }
  .stubs { gap: 18px 12px; margin-top: 14px; }
  .art {
    --ticket-height: clamp(186px, 46svh - 126px, 340px);
    width: min(100%, var(--ticket-height) * 846 / 1860);
    aspect-ratio: 846 / 1860;
    margin: auto;
  }
  .art:has(.double) { aspect-ratio: 480 / 994; width: min(100%, var(--ticket-height) * 480 / 994); }
  .art .double { width: 320%; left: -4.8%; top: -1%; }
  .label { flex-direction: column; gap: 3px; font-size: clamp(13px, 3.7vw, 17px); }
  .actions { justify-content: space-between; gap: 4px; }
  .actions button, .actions a { padding: 10px 8px; }
  .preview.portrait { width: min(90%, 26svh); }
}
@media (prefers-reduced-motion: reduce) {
  .stubs button, .lit img, .lit .art::after, .preview { animation: none; }
  .lit .art::after { display: none; }
  .art { transition: none; }
}
.preview.reverse{aspect-ratio:auto;max-height:58vh;overflow:auto}
.actions{flex-wrap:wrap}
@media(prefers-reduced-motion:no-preference){.preview.reverse img{animation:turn .45s ease-out}@keyframes turn{from{transform:perspective(700px) rotateY(78deg)}}}
</style>
