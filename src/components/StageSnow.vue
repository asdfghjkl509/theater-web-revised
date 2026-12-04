<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue';

const canvas = ref();
let stop;

// Snow-catching edges traced on the 1774 × 887 stage image.
const ledges = [
  { points: [[820,481],[831,462],[855,444],[886,437],[917,445],[943,464],[954,485]], capacity: 6, catchRate: .77 },
  ...[115,163,411,567,699].flatMap(y => [
    { points: [[388,y],[692,y]], capacity: 5, catchRate: .24 },
    { points: [[1080,y],[1386,y]], capacity: 5, catchRate: .24 },
  ]),
  { points: [[1220,679],[1259,677],[1274,684]], capacity: 5, catchRate: .77 },
  { points: [[1257,649],[1334,647],[1345,654]], capacity: 6, catchRate: .72 },
  { points: [[1383,676],[1452,674],[1461,680]], capacity: 6, catchRate: .77 },
];

onMounted(() => {
  const layer = canvas.value;
  const pen = layer.getContext('2d');
  if (!pen) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const flakes = [];
  const settled = [];
  const floorSnow = new Map();
  const shelves = ledges.map(ledge => ({ ...ledge, pockets: new Map() }));
  const slides = [];
  let width, height, floor, frame, lastFrame, nextFlake = 0, scale, imageLeft, imageTop;

  function resize() {
    width = layer.clientWidth;
    height = layer.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    layer.width = Math.round(width * ratio);
    layer.height = Math.round(height * ratio);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Match the stage crop used behind the seat map, including the portrait framing.
    const portrait = height >= width;
    const stageHeight = height * (portrait ? .74 : 1) * 1.06;
    const imageHeight = Math.max(stageHeight, width * 1.06 / 2);
    const center = height * (portrait ? .443 : .5);
    scale = imageHeight / 887;
    imageLeft = width / 2 - 887 * scale;
    imageTop = center - imageHeight / 2;
    floor = {
      back: Math.min(height * .89, center + imageHeight * .32),
      front: Math.min(height * (portrait ? .81 : .88), center + imageHeight * (portrait ? .44 : .48)),
    };
    draw();
  }

  function dot(x, y, radius) {
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fill();
  }

  function floorY(depth) {
    return floor.back + (floor.front - floor.back) * depth;
  }

  function ledgeY(shelf, x) {
    const segment = shelf.points.findIndex(point => point[0] >= x);
    if (segment < 1) return Infinity;
    const [left, top] = shelf.points[segment - 1];
    const [right, bottom] = shelf.points[segment];
    return top + (bottom - top) * (x - left) / (right - left);
  }

  function collect(shelf, x, y) {
    const key = Math.floor(x / 23);
    const pocket = shelf.pockets.get(key) ?? { x, amount: 0 };
    shelf.pockets.set(key, pocket);
    if (++pocket.amount < shelf.capacity) return;
    pocket.amount = Math.ceil(shelf.capacity / 3);
    const middle = (shelf.points[0][0] + shelf.points.at(-1)[0]) / 2;
    const direction = x < middle ? -1 : 1;
    for (let i = 0; i < 7; i++) {
      slides.push({ x: x - direction * i * 1.8, y, vx: direction * (28 + Math.random() * 16), vy: i * 6, size: i === 0 ? 2.8 : .45 + Math.random() * .65, depth: Math.random(), shelf, glide: .27 + i * .034 });
    }
  }

  function settleOnFloor(snow) {
    if (snow.x < 0 || snow.x > 1) return;
    settled.push(snow);
    const key = Math.floor(snow.x * 48) + 49 * Math.floor(snow.depth * 5);
    const patch = floorSnow.get(key) ?? { x: snow.x, depth: snow.depth, amount: 0 };
    patch.amount = Math.min(20, patch.amount + 1);
    floorSnow.set(key, patch);
  }

  function drawShelf(shelf) {
    if (!shelf.pockets.size) return;
    const start = shelf.points[0][0] + .01;
    const end = shelf.points.at(-1)[0];
    const edge = [];
    for (let x = start; x <= end; x += 2) {
      let thickness = 0;
      for (const pocket of shelf.pockets.values()) {
        const spread = (x - pocket.x) / (5 + pocket.amount * 1.8);
        thickness += Math.max(0, 1 - spread * spread) ** 2 * pocket.amount * .77;
      }
      edge.push([imageLeft + x * scale, imageTop + ledgeY(shelf, x) * scale, thickness * scale]);
    }
    pen.fillStyle = '#e0e3e2';
    pen.globalAlpha = .72;
    pen.beginPath();
    pen.moveTo(edge[0][0], edge[0][1]);
    for (const [x, y, thick] of edge) pen.lineTo(x, y - thick);
    for (let i = edge.length - 1; i >= 0; i--) pen.lineTo(edge[i][0], edge[i][1]);
    pen.closePath();
    pen.fill();
  }

  function draw() {
    pen.clearRect(0, 0, width, height);
    for (const patch of floorSnow.values()) {
      const y = floorY(patch.depth);
      const x = patch.x * width;
      const radius = Math.min(24, 5 + patch.amount * 1.25);
      pen.save();
      pen.translate(x, y);
      pen.scale(1, .30 + patch.depth * .13);
      const snow = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
      snow.addColorStop(0, '#dee6e9');
      snow.addColorStop(1, '#dee6e900');
      pen.globalAlpha = Math.min(.28, patch.amount * .018);
      pen.fillStyle = snow;
      dot(0, 0, radius);
      pen.restore();
    }
    pen.fillStyle = '#edf0ef';
    for (const snow of settled) {
      pen.globalAlpha = snow.opacity * .28;
      dot(snow.x * width, floorY(snow.depth), snow.size * .67);
    }
    for (const shelf of shelves) drawShelf(shelf);
    pen.fillStyle = '#fff';
    pen.globalAlpha = .86;
    for (const snow of slides) dot(imageLeft + snow.x * scale, imageTop + snow.y * scale, snow.size);
    for (const snow of flakes) {
      pen.globalAlpha = snow.opacity;
      dot(snow.x * width, snow.y * height, snow.size);
    }
    pen.globalAlpha = 1;
  }

  function animate(now) {
    const seconds = Math.min((now - (lastFrame ?? now)) / 1000, .05);
    lastFrame = now;
    nextFlake += seconds * Math.min(37, Math.max(17, width / 35));
    while (nextFlake >= 1) {
      const depth = Math.random();
      flakes.push({
        x: Math.random(), y: -4 / height, depth,
        speed: 48 + Math.random() * 58,
        size: .7 + Math.random() * 1.35,
        phase: Math.random() * Math.PI * 2,
        opacity: .46 + Math.random() * .43,
      });
      nextFlake--;
    }
    for (let i = flakes.length - 1; i >= 0; i--) {
      const snow = flakes[i];
      const previousY = snow.y * height;
      snow.y += snow.speed * seconds / height;
      snow.x += (5 + 12 * Math.sin(now / 1000 + snow.phase)) * seconds / width;
      const imageX = (snow.x * width - imageLeft) / scale;
      let hit;
      for (const shelf of shelves) {
        const y = ledgeY(shelf, imageX);
        const screenY = imageTop + y * scale;
        if (previousY <= screenY && snow.y * height >= screenY && snow.depth < shelf.catchRate && (!hit || y < hit.y)) hit = { shelf, y };
      }
      if (hit) {
        collect(hit.shelf, imageX, hit.y);
        flakes.splice(i, 1);
        continue;
      }
      if (snow.y * height < floorY(snow.depth)) continue;
      settleOnFloor(snow);
      flakes.splice(i, 1);
    }
    for (let i = slides.length - 1; i >= 0; i--) {
      const snow = slides[i];
      snow.x += snow.vx * seconds;
      snow.glide -= seconds;
      if (snow.glide > 0) {
        const edge = ledgeY(snow.shelf, snow.x);
        if (Number.isFinite(edge)) { snow.y = edge - snow.size; continue; }
        snow.glide = 0;
      }
      snow.vy += seconds * 265;
      snow.y += snow.vy * seconds;
      if (imageTop + snow.y * scale < floorY(snow.depth)) continue;
      const x = (imageLeft + snow.x * scale) / width;
      settleOnFloor({ x, depth: snow.depth, size: snow.size, opacity: .85 });
      slides.splice(i, 1);
    }
    if (settled.length > 1850) settled.splice(0, settled.length - 1850);
    draw();
    frame = requestAnimationFrame(animate);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    lastFrame = undefined;
    if (!motion.matches) frame = requestAnimationFrame(animate);
    else {
      flakes.length = 0;
      slides.length = 0;
      draw();
    }
  }

  resize();
  window.addEventListener('resize', resize);
  motion.addEventListener('change', syncMotion);
  syncMotion();
  stop = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    motion.removeEventListener('change', syncMotion);
  };
});

onBeforeUnmount(() => stop?.());
</script>

<template>
  <canvas ref="canvas" class="stage-snow" aria-hidden="true" />
</template>

<style scoped>
.stage-snow { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
</style>
