<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { sceneUrl } from '../ergouGuide';

const props = defineProps({ from: String, reverse: Boolean });
const emit = defineEmits(['settled']);
const canvas = ref();
const duration = 1160;
let frame;

// Keep both stationary halves visible beneath a two-sided sheet.
// Copies are inert and disposable, so the live games retain their state.
function bindSpread(holder, layer) {
  const old = holder.querySelector(':scope > [data-outgoing=true]');
  const next = holder.querySelector(':scope > [data-outgoing=false]');
  if (!old || !next) return false;
  const sign = props.reverse ? -1 : 1;
  const faces = [old, next].map((source, index) => {
    const side = index ? -sign : sign;
    const face = document.createElement('div');
    face.className = 'turn-face';
    face.style.left = side > 0 ? '50%' : '0';
    face.style.transformOrigin = side > 0 ? 'left center' : 'right center';
    const copy = source.cloneNode(true);
    copy.removeAttribute('data-outgoing');
    copy.inert = true;
    copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    copy.querySelectorAll('canvas').forEach((el, i) => {
      el.getContext('2d')?.drawImage(source.querySelectorAll('canvas')[i], 0, 0);
    });
    Object.assign(copy.style, { inset:'0 auto 0 ' + (side > 0 ? '-100%' : '0'), width:'200%' });
    face.append(copy);
    layer.append(face);
    return face;
  });
  let start;
  function turn(now) {
    start ??= now;
    const t = Math.min(1, (now - start) / duration);
    const progress = t * t * (3 - 2 * t);
    const lift = Math.sin(Math.PI * progress);
    const edge = 50 + 50 * Math.cos(Math.PI * progress);
    // Reveal the destination beneath the leading edge on the return stroke.
    const clip = Math.min(50, edge);
    holder.style.setProperty('--paper-top', clip + '%');
    holder.style.setProperty('--paper-bottom', clip + '%');
    faces.forEach((face, i) => {
      const angle = sign * (i - progress) * 180;
      face.style.transform = 'perspective(210vw) rotateY(' + angle + 'deg) skewY(' + (-sign * lift * 3) + 'deg)';
      face.style.setProperty('--lift', lift);
      face.style.setProperty('--shine', (12 + 76 * progress) + '%');
    });
    if (t < 1) frame = requestAnimationFrame(turn);
    else emit('settled');
  }
  frame = requestAnimationFrame(turn);
  return true;
}

onMounted(() => {
  const surface = canvas.value;
  const holder = surface.parentElement.parentElement;
  if (matchMedia('(orientation:landscape) and (min-width:761px)').matches &&
      bindSpread(holder, surface.parentElement)) return;
  const ctx = surface.getContext('2d');
  const leaf = new Image();
  leaf.src = '/assets/ergou/late/memoir.png';
  let began;

  function draw(now) {
    began ??= now;
    const time = Math.min((now - began) / duration, 1);
    const progress = time * time * (3 - 2 * time);
    const width = holder.clientWidth;
    const height = holder.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2);
    if (surface.width !== Math.round(width * dpr) || surface.height !== Math.round(height * dpr)) {
      surface.width = Math.round(width * dpr);
      surface.height = Math.round(height * dpr);
    }
    const flex = Math.sin(time * Math.PI);
    const fold = width * (1.09 - 1.23 * progress);
    const tilt = width * .19 * flex;
    holder.style.setProperty('--paper-top', fold + tilt + 'px');
    holder.style.setProperty('--paper-bottom', fold - tilt + 'px');

    if (ctx && width && height) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
    const extent = width * (.03 + .39 * flex);
      const point = (arc, across) => {
        // Cross-sections widen toward the lifted corner. The last section
        // hooks back slightly, like the underside of a sheet curling over.
        const bend = Math.sin(arc * 1.82);
        const taper = .51 + .55 * across;
        return [
          fold + tilt * (1 - 2 * across) - extent * taper * bend,
          across * height + extent * (.12 - .68 * across ** 2) * bend,
        ];
      };

      function band(start, end) {
        ctx.beginPath();
        ctx.moveTo(...point(start, 0));
        ctx.lineTo(...point(end, 0));
        for (let row = 1; row <= 18; row++) ctx.lineTo(...point(end, row / 18));
        for (let row = 18; row >= 0; row--) ctx.lineTo(...point(start, row / 18));
        ctx.closePath();
      }

      // A shadow travels over the newly exposed scene, outside the fold.
      ctx.save();
      ctx.lineWidth = Math.max(2, extent * .17);
      ctx.strokeStyle = 'rgba(38, 19, 9, ' + .42 * flex + ')';
      ctx.shadowBlur = Math.max(7, extent * .17);
      ctx.shadowColor = 'rgba(27, 13, 8, .65)';
      ctx.beginPath();
      ctx.moveTo(fold + tilt, -4);
      ctx.lineTo(fold - tilt, height + 4);
      ctx.stroke();
      ctx.restore();

      // Texture the underside with the supplied diary artwork, then shade
      // the curved surface from the fold to its lit outer edge.
      ctx.save();
      band(0, .86);
      ctx.clip();
      ctx.fillStyle = '#c99c65';
      ctx.fillRect(0, 0, width, height);
      if (leaf.complete && leaf.naturalWidth) {
        const left = fold - tilt - extent * 1.3;
        ctx.drawImage(leaf, leaf.naturalWidth * .51, leaf.naturalHeight * .06,
          leaf.naturalWidth * .39, leaf.naturalHeight * .86,
          left, -height * .08, tilt * 2 + extent * 1.6, height * 1.12);
      }
      const [hingeX, hingeY] = point(0, .55);
      const [edgeX] = point(.86, .55);
      const light = ctx.createLinearGradient(hingeX, hingeY, edgeX, hingeY - (hingeX - edgeX) * tilt * 2 / height);
      light.addColorStop(0, '#41241183');
      light.addColorStop(.17, '#4124112b');
      light.addColorStop(.40, '#ffedd21a');
      light.addColorStop(.64, '#ffedd271');
      light.addColorStop(.86, '#ffedd229');
      light.addColorStop(1, '#9b652936');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // Thin worn rim, with the bottom-right corner lifting first.
      ctx.beginPath();
      ctx.moveTo(...point(.86, 0));
      for (let row = 1; row <= 24; row++) ctx.lineTo(...point(.86, row / 24));
      ctx.strokeStyle = '#e5bc87';
      ctx.lineWidth = 1.35;
      ctx.stroke();
    }

    if (time < 1) frame = requestAnimationFrame(draw);
    else emit('settled');
  }

  frame = requestAnimationFrame(draw);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  const holder = canvas.value?.parentElement?.parentElement;
  holder?.style.removeProperty('--paper-top');
  holder?.style.removeProperty('--paper-bottom');
});
</script>

<template>
  <div class="ergou-turn" :class="{ 'turn-back': props.reverse }" aria-hidden="true">
    <canvas ref="canvas" class="ergou-turn-sheet"></canvas>
    <img v-if="from === 'rhythm'" class="ergou-turn-letter" :src="sceneUrl('scored-mail')" alt="">
  </div>
</template>

<style>
.ergou .ergou-turn.turn-back:has(.turn-face) { transform:none }
.turn-face {
  position:absolute; top:0; width:50%; height:100%; overflow:hidden;
  backface-visibility:hidden; will-change:transform; background:#e8bb83;
  box-shadow:0 0 calc(60px * var(--lift)) #240f03ae;
}
.turn-face::after {
  content:''; position:absolute; inset:0; z-index:20; opacity:var(--lift);
  background:linear-gradient(97deg,#321502a1,transparent 30%,#fff4cd99 var(--shine),#72320966 92%,#ffdf9b);
  box-shadow:inset 0 0 0 2px #ffe3ae,inset 0 0 38px #5024088c;
}
.turn-face * { animation-play-state:paused!important }
</style>
