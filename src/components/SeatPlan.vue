<script setup>
/* 二维座位图。坐标直接用 seats.json 里的真实米制位置（x 向右，z 向远），
 * 所以平面图的每一张椅子都和三维场景里的同一张对齐。
 * viewBox 以米为单位，描边宽度也用米，缩放时比例不会跑。 */
import { computed } from 'vue';
import { ZONES, seatLabel } from '../seatData';

const props = defineProps({
  data: { type: Object, required: true }, // seats.json
  selected: { type: String, default: '' },
  hovered: { type: String, default: '' },
});
const emit = defineEmits(['select', 'hover']);

const PAD = 0.7;
const box = computed(() => {
  const b = props.data.bounds;
  const x0 = b.min[0] - PAD;
  const z0 = b.min[2] - PAD;
  return {
    x: x0,
    y: z0,
    w: b.max[0] - b.min[0] + PAD * 2,
    h: b.max[2] - b.min[2] + PAD * 2,
  };
});

const deck = computed(() => {
  const d = props.data.stage?.deck;
  if (!d) return null;
  return { x: d.min[0], y: d.min[2], w: d.max[0] - d.min[0], h: d.max[2] - d.min[2] };
});

// 漫画墙一侧的长平台就是后方表演区，取房间远端一条带。
const apron = computed(() => {
  const b = props.data.bounds;
  return { x: b.min[0] + 0.5, y: b.min[2] + 0.35, w: b.max[0] - b.min[0] - 1.0, h: 0.95 };
});

const seats = computed(() => props.data.seats);

// 区标签放在该区所有座位的外缘，避免压在椅子上
const zoneTags = computed(() => {
  const acc = {};
  for (const s of seats.value) {
    const a = (acc[s.zone] ||= { xs: [], zs: [] });
    a.xs.push(s.position[0]);
    a.zs.push(s.position[2]);
  }
  return Object.entries(acc).map(([zone, a]) => {
    const cx = a.xs.reduce((p, c) => p + c, 0) / a.xs.length;
    const cz = Math.max(...a.zs);
    return { zone, x: cx, y: cz + 0.78, name: ZONES[zone]?.name || zone };
  });
});

function deg(s) {
  return (s.heading * 180) / Math.PI;
}
</script>

<template>
  <div class="seat-plan" :data-has-choice="!!selected">
    <svg
      :viewBox="`${box.x} ${box.y} ${box.w} ${box.h}`"
      role="group"
      aria-label="小剧场座位图，俯视"
    >
      <!-- 房间轮廓 -->
      <rect
        :x="data.bounds.min[0]"
        :y="data.bounds.min[2]"
        :width="data.bounds.max[0] - data.bounds.min[0]"
        :height="data.bounds.max[2] - data.bounds.min[2]"
        class="room"
      />

      <!-- 后方表演区 -->
      <rect :x="apron.x" :y="apron.y" :width="apron.w" :height="apron.h" class="apron" />
      <text :x="0" :y="apron.y + apron.h / 2 + 0.17" class="area-label">表 演 区 域</text>

      <!-- 中央木台 -->
      <g v-if="deck">
        <rect :x="deck.x" :y="deck.y" :width="deck.w" :height="deck.h" class="deck" />
        <text :x="deck.x + deck.w / 2" :y="deck.y + deck.h / 2 + 0.17" class="area-label">
          中 央 木 台
        </text>
      </g>

      <!-- 座位 -->
      <g v-for="s in seats" :key="s.id" :transform="`translate(${s.position[0]} ${s.position[2]}) rotate(${deg(s)})`">
        <g
          class="seat-mark"
          :class="'zone-' + s.zone"
          :data-chosen="selected === s.id"
          role="button"
          tabindex="0"
          :aria-label="seatLabel(s)"
          :aria-pressed="selected === s.id"
          @click="emit('select', s)"
          @keydown.enter.prevent="emit('select', s)"
          @keydown.space.prevent="emit('select', s)"
          @mouseenter="emit('hover', s.id)"
          @mouseleave="emit('hover', '')"
          @focus="emit('hover', s.id)"
          @blur="emit('hover', '')"
        >
          <title>{{ seatLabel(s) }}</title>
          <rect x="-0.21" y="-0.21" width="0.42" height="0.42" rx="0.08" />
          <!-- 椅背朝向，一眼看出这张椅子面向哪儿 -->
          <path d="M-0.17 0.18 H0.17" class="back" />
        </g>
      </g>

      <!-- 分区标注 -->
      <text v-for="t in zoneTags" :key="t.zone" :x="t.x" :y="t.y" class="zone-label">
        {{ t.name }}
      </text>

      <!-- 观众入口 -->
      <text :x="data.bounds.min[0] + 1.6" :y="data.bounds.max[2] - 0.3" class="entry">
        ↓ 观众入口
      </text>
    </svg>
  </div>
</template>

<style scoped>
.seat-plan {
  width: 100%;
}

svg {
  width: 100%;
  height: auto;
  display: block;
  overflow: visible;
}

.room {
  fill: none;
  stroke: var(--hair);
  stroke-width: 0.035;
}

.apron {
  fill: color-mix(in srgb, var(--glass-900) 70%, transparent);
  stroke: color-mix(in srgb, var(--glass-600) 60%, transparent);
  stroke-width: 0.025;
}

.deck {
  fill: color-mix(in srgb, var(--brass-700) 22%, transparent);
  stroke: color-mix(in srgb, var(--brass-500) 46%, transparent);
  stroke-width: 0.03;
}

.area-label {
  fill: var(--t2);
  font-family: var(--font-display);
  font-size: 0.34px;
  letter-spacing: 0.06px;
  text-anchor: middle;
  opacity: 0.8;
}

.zone-label {
  fill: var(--t3);
  font-family: var(--font-display);
  font-size: 0.4px;
  letter-spacing: 0.05px;
  text-anchor: middle;
}

.entry {
  fill: var(--t3);
  font-size: 0.3px;
  font-family: var(--font-ui);
}

.seat-mark {
  cursor: pointer;
  outline: none;
}

.seat-mark rect {
  stroke: rgb(10 12 14 / 0.65);
  stroke-width: 0.022;
}

.seat-mark .back {
  stroke: rgb(10 12 14 / 0.5);
  stroke-width: 0.055;
  stroke-linecap: round;
  fill: none;
}

.zone-A rect {
  fill: var(--zone-a);
}

.zone-B rect {
  fill: var(--zone-b);
}

.zone-C rect {
  fill: var(--zone-c);
}

.seat-mark:focus-visible rect {
  stroke: var(--brass-300);
  stroke-width: 0.07;
}

.seat-mark[data-chosen='true'] rect {
  fill: #fff6e4;
  stroke: var(--brass-300);
  stroke-width: 0.06;
}
</style>
