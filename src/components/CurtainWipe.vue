<script setup>
// 路由转场遮罩：暗幕上下合拢 → 换内容 → 一道铜色光带下扫带出新页。
// 相位由 router.js 驱动，这里只负责呈现。
import { curtainPhase, curtainTiming, isShop, route } from '../router';
</script>

<template>
  <div
    class="curtain"
    :data-phase="curtainPhase"
    aria-hidden="true"
    :data-venue="isShop ? 'small' : route.name === 'hall' ? 'grand' : undefined"
    :style="{
      visibility: curtainPhase === 'idle' ? 'hidden' : 'visible',
      '--curtain-close': curtainTiming.close + 'ms',
      '--curtain-open': curtainTiming.open + 'ms',
    }"
  >
    <div class="curtain-panel"></div>
    <div class="curtain-panel"></div>
    <div class="curtain-beam"></div>
  </div>
</template>
