<script setup>
import { ref, watch } from 'vue';

const props = defineProps({
  seat: { type: Object, default: null },
  hint: { type: String, default: '请选择一个席位' },
  total: { type: Number, default: 0 },
});

// 换座时让座号翻一下，让变化被看见
const flip = ref(false);
watch(
  () => props.seat?.id,
  () => {
    flip.value = false;
    requestAnimationFrame(() => (flip.value = true));
    setTimeout(() => (flip.value = false), 600);
  }
);
</script>

<template>
  <div class="ticket-bar" role="status">
    <div class="stub">
      <div class="meta">
        <span class="t-label">观演席位</span>
        <p v-if="seat" class="seat" :class="{ 'stub-flip': flip }">
          <span v-if="seat.label">{{ seat.label }}</span>
          <template v-else>
            <span class="zone">{{ seat.zone }} 区</span>
          <span class="t-num num">{{ seat.row }}</span>
          <span class="unit">排</span>
          <span class="t-num num">{{ seat.number }}</span>
          <span class="unit">座</span>
          </template>
        </p>
        <p v-else class="empty">{{ hint }}</p>
      </div>
      <div class="perf" aria-hidden="true"></div>
      <div class="side">
        <span class="t-label">全场</span>
        <p class="t-num count">{{ total }}</p>
      </div>
    </div>
    <div class="acts"><slot /></div>
  </div>
</template>

<style scoped>
.ticket-bar {
  position: fixed;
  inset: auto 0 0;
  z-index: var(--z-ticket);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s5);
  padding: var(--s4) var(--gutter) max(var(--s4), env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--ink-950) 88%, transparent);
  backdrop-filter: blur(16px) saturate(1.2);
  border-top: 1px solid var(--hair);
}

.stub {
  display: flex;
  align-items: stretch;
  gap: var(--s5);
  min-width: 0;
}

.meta {
  min-width: 0;
}

.seat {
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin-top: 4px;
  font-family: var(--font-display);
  transform-origin: center top;
}

.zone {
  font-size: 22px;
  white-space: nowrap;
  letter-spacing: 0.1em;
  color: var(--brass-400);
}

.num {
  font-size: 26px;
  color: var(--t1);
}

.unit {
  font-size: 14px;
  color: var(--t2);
  margin-right: 6px;
}

.empty {
  margin-top: 6px;
  font-size: var(--fs-sm);
  color: var(--t3);
  letter-spacing: 0.08em;
}

/* 票根齿孔 */
.perf {
  width: 1px;
  align-self: stretch;
  background-image: radial-gradient(circle at 50% 0, transparent 2.4px, var(--hair-strong) 2.5px);
  background-size: 1px 9px;
}

.side {
  display: none;
}

.count {
  margin-top: 6px;
  font-size: 20px;
  color: var(--t2);
}

.acts {
  display: flex;
  align-items: center;
  gap: var(--s3);
  flex: none;
}

@media (min-width: 640px) {
  .side {
    display: block;
  }
}

@media (max-width: 520px) {
  .ticket-bar {
    gap: var(--s3);
    padding-inline: var(--s4);
  }
  .acts { flex-wrap: wrap; justify-content: flex-end; flex: 0 1 auto; }
  .acts :deep(button) { padding-inline: var(--s2); }
  .num, .unit { flex-shrink: 0; }
  .num {
    font-size: 21px;
  }
  .zone {
    font-size: 18px;
  }
}
</style>

