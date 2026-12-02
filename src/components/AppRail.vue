<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { crumbs, go, route } from '../router';

const shrunk = ref(false);
function onScroll() {
  shrunk.value = (window.scrollY || document.documentElement.scrollTop) > 24;
}
onMounted(() => {
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
});
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll));
</script>

<template>
  <header class="rail" :data-shrunk="shrunk">
    <!-- 抽象台口标记。本站不设系统名，这里不放 wordmark。 -->
    <a class="mark" href="#/" aria-label="返回首页" @click.prevent="go('/')">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 21V9a9 9 0 0 1 18 0v12" />
        <path d="M3 21h18" />
        <path d="M12 21V6" opacity=".45" />
      </svg>
    </a>

    <nav class="crumbs" aria-label="位置">
      <template v-for="(c, i) in crumbs" :key="c.label">
        <span class="sep" aria-hidden="true">/</span>
        <a
          v-if="c.to && i < crumbs.length - 1"
          :href="'#' + c.to"
          @click.prevent="go(c.to)"
          >{{ c.label }}</a
        >
        <span v-else class="here" aria-current="page">{{ c.label }}</span>
      </template>
    </nav>

    <div class="actions">
      <a
        v-if="route.name === 'home'"
        class="lnk"
        href="#/shop"
        @click.prevent="go('/shop')"
        >小剧场</a
      >
      <a
        v-if="route.name === 'home'"
        class="lnk"
        href="#/hall"
        @click.prevent="go('/hall')"
        >大剧场</a
      >
      <slot />
    </div>
  </header>
</template>

<style scoped>
.rail {
  position: fixed;
  inset: 0 0 auto;
  z-index: var(--z-rail);
  display: flex;
  align-items: center;
  gap: var(--s4);
  height: 64px;
  padding-inline: var(--gutter);
  transition:
    height var(--d3) var(--e-soft),
    background-color var(--d3) var(--e-soft),
    border-color var(--d3) var(--e-soft),
    backdrop-filter var(--d3) var(--e-soft);
  border-bottom: 1px solid transparent;
}

.rail[data-shrunk='true'] {
  height: 52px;
  background: color-mix(in srgb, var(--ink-950) 78%, transparent);
  backdrop-filter: blur(14px) saturate(1.2);
  border-bottom-color: var(--hair);
}

.mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  color: var(--brass-400);
  transition: transform var(--d2) var(--e-pop);
}

.mark:hover {
  transform: translateY(-2px);
}

.mark svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
}

.crumbs {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: var(--fs-sm);
  letter-spacing: 0.08em;
  color: var(--t2);
  overflow: hidden;
  white-space: nowrap;
}

.crumbs a {
  color: var(--t2);
  transition: color var(--d1) var(--e-soft);
}

.crumbs a:hover {
  color: var(--brass-400);
}

.sep {
  color: var(--t3);
  opacity: 0.55;
}

.here {
  color: var(--t1);
  font-family: var(--font-display);
  letter-spacing: 0.1em;
}

.actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: var(--s5);
  flex: none;
}

.lnk {
  position: relative;
  font-size: var(--fs-sm);
  letter-spacing: 0.14em;
  color: var(--t2);
  padding-block: 4px;
  transition: color var(--d1) var(--e-soft);
}

.lnk::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 1px;
  background: var(--brass-400);
  transform: scaleX(0);
  transform-origin: right;
  transition: transform var(--d2) var(--e-out);
}

.lnk:hover {
  color: var(--brass-300);
}

.lnk:hover::after {
  transform: scaleX(1);
  transform-origin: left;
}

@media (max-width: 680px) {
  .rail {
    gap: var(--s3);
  }
  .actions {
    gap: var(--s4);
  }
  .lnk {
    font-size: 12px;
    letter-spacing: 0.08em;
  }
}
</style>
