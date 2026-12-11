<script setup>
import { computed, ref, watch } from 'vue';
import ErgouClues from './ErgouClues.vue';
import { letters, people, sceneUrl } from '../ergouGuide';
import './ergou-stage.css';

const props = defineProps({
  beat: { type: Object, required: true }, state: { type: Object, required: true },
  motion: Boolean, turning: Boolean,
});
const emit = defineEmits(['open', 'inspect', 'lamp', 'reveal', 'person', 'split', 'echo', 'letter', 'deliver']);
const stage = ref();
const drag = ref(null);
const landing = ref(null);
const photoClose = ref();
const photoProp = ref();
const mailButtons = [];
const recipients = letters.map(letter => people.find(person => person.name === letter.to));
const bubbles = ['鱼？', '面？！', '咯咯？'];
const camp = ['beat-one', 'beat-three', 'beat-five'];
const campX = [21, 48, 76];
const inspectedPerson = computed(() => people.find(person => person.name === props.state.person));
const photoTarget = computed(() => props.state.person === '常志胜');

function aim(event) {
  if (!props.motion || props.turning || event.pointerType !== 'mouse') return;
  const bounds = stage.value.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - .5;
  const y = (event.clientY - bounds.top) / bounds.height - .5;
  stage.value.style.setProperty('--drift-x', x * -14 + 'px');
  stage.value.style.setProperty('--drift-y', y * -10 + 'px');
  stage.value.style.setProperty('--touch-x', (x + .5) * 100 + '%');
  stage.value.style.setProperty('--touch-y', (y + .5) * 100 + '%');
}
function centerStage() {
  for (const property of ['--drift-x', '--drift-y', '--touch-x', '--touch-y']) stage.value.style.removeProperty(property);
}

watch(() => props.state.inspect, (open, _, onCleanup) => {
  const frame = requestAnimationFrame(() => {
    const button = open ? photoClose.value : photoProp.value;
    if (!props.state.opening) button?.focus({ preventScroll: true });
  });
  onCleanup(() => cancelAnimationFrame(frame));
});
watch(() => props.beat.kind, () => { drag.value = null; landing.value = null; });

function startLetter(event, index) {
  if (!event.isPrimary || event.button !== 0) return;
  const bounds = stage.value.getBoundingClientRect();
  drag.value = {
    id: event.pointerId, index, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
    left: bounds.left, top: bounds.top, moving: false, target: '',
  };
  event.currentTarget.setPointerCapture(event.pointerId);
}
function moveLetter(event) {
  if (drag.value?.id !== event.pointerId) return;
  const item = drag.value;
  item.x = event.clientX;
  item.y = event.clientY;
  if (Math.hypot(item.startX - item.x, item.startY - item.y) >= 9) item.moving = true;
  if (item.moving) item.target = document.elementFromPoint(item.x, item.y)?.closest('[data-recipient]')?.dataset.recipient ?? '';
}
function deliver(index, name, from) {
  if (!Number.isInteger(index) || props.state.matched.includes(index)) {
    emit('deliver', name, index);
    return;
  }
  if (letters[index].to === name) {
    const sender = mailButtons[index].getBoundingClientRect();
    const recipient = [...stage.value.querySelectorAll('[data-recipient]')].find(node => node.dataset.recipient === name);
    const target = recipient.getBoundingClientRect();
    const bounds = stage.value.getBoundingClientRect();
    landing.value = {
      token: performance.now(), art: letters[index].art,
      style: {
        '--from-x': (from?.x ?? sender.left + sender.width / 2) - bounds.left + 'px',
        '--from-y': (from?.y ?? sender.top + sender.height / 2) - bounds.top + 'px',
        '--to-x': target.left + target.width / 2 - bounds.left + 'px',
        '--to-y': target.top + target.height * .63 - bounds.top + 'px',
      },
    };
  }
  emit('deliver', name, index);
}
function endLetter(event) {
  if (drag.value?.id !== event.pointerId) return;
  const item = drag.value;
  drag.value = null;
  if (event.type !== 'pointerup') return;
  if (item.moving && item.target) deliver(item.index, item.target, item);
  else emit('letter', item.index);
}
</script>

<template>
  <figure ref="stage" class="ergou-stage" :data-lit="state.lit" :data-kind="beat.kind"
    :data-solved="photoTarget" :data-breath="state.breath"
    @pointermove="aim" @pointerleave="centerStage" @keydown.esc="state.inspect && emit('inspect', false)">
    <div class="ergou-camera" aria-hidden="true">
      <Transition name="ergou-dissolve">
        <img :key="beat.scene" class="ergou-scene" :src="sceneUrl(beat.scene)" alt="">
      </Transition>
    </div>
    <div class="ergou-stage-light" aria-hidden="true"></div>

    <template v-if="['cover', 'dust'].includes(beat.kind)">
      <div class="ergou-desk" aria-hidden="true"></div>
      <button class="ergou-prop ergou-lamp" type="button" :aria-pressed="state.lit"
        :aria-label="state.lit ? '调暗台灯' : '点亮台灯'" @click="emit('lamp')">
        <img :src="sceneUrl('desk-lamp')" alt="">
      </button>
      <button v-if="beat.kind === 'cover'" ref="photoProp" class="ergou-prop ergou-photo-prop" type="button" aria-label="查看桌上的旧照片"
        @click="emit('inspect', true)"><img :src="sceneUrl('old-photo')" alt=""></button>
      <img class="ergou-glasses" :src="sceneUrl('glasses')" alt="">
      <div class="ergou-diary" :data-opening="state.opening">
        <button v-if="beat.kind === 'cover' && !state.opening" class="ergou-prop ergou-book-prop" type="button"
          aria-label="翻开桌上的回忆录" @click="emit('open')"><img :src="sceneUrl('closed-book')" alt=""></button>
        <div v-else-if="beat.kind === 'cover'" class="ergou-book-opening" aria-hidden="true"></div>
        <template v-else>
          <img class="ergou-book-spread" :src="sceneUrl('open-book')" alt="">
          <ErgouClues class="ergou-book-clues" :revealed="state.clues" @reveal="emit('reveal', $event)" />
        </template>
      </div>
      <Transition name="ergou-inspect">
        <div v-if="state.inspect" class="ergou-inspect">
          <button ref="photoClose" type="button" class="ergou-prop" aria-label="把旧照片放回桌上" @click="emit('inspect', false)">
            <img :src="sceneUrl('old-photo')" alt="旧照片上的战士们">
            <span>把照片放回桌上</span>
          </button>
        </div>
      </Transition>
    </template>

    <div v-if="beat.kind === 'portraits'" class="ergou-photo-work">
      <div class="ergou-group-photo">
        <img :src="sceneUrl('group-photo')" alt="四连二班战友合照">
        <button v-for="(person, index) in people" :key="person.name" type="button" class="ergou-face-target"
          :style="{ left: person.left + '%', top: person.top + '%' }"
          :aria-label="'查看合照中的第 ' + (index + 1) + ' 位战友'"
          :aria-pressed="state.person === person.name" @click="emit('person', person.name)">
          <span>{{ state.person === person.name ? person.name : index + 1 }}</span>
        </button>
      </div>
      <Transition name="ergou-ink">
        <figure v-if="inspectedPerson" :key="inspectedPerson.name" class="ergou-develop" :data-identified="photoTarget">
          <img :src="sceneUrl(inspectedPerson.art)" alt="">
          <figcaption>{{ inspectedPerson.name }}</figcaption>
        </figure>
      </Transition>
    </div>

    <div v-if="beat.kind === 'village'" class="ergou-split" :style="{ '--split': state.split + '%' }">
      <img :src="sceneUrl('village')" alt="">
      <div class="ergou-split-shadow" aria-hidden="true"></div>
      <span class="ergou-split-handle" aria-hidden="true">‹　›</span>
      <input type="range" min="0" max="100" :value="state.split" aria-label="揭开书页，查看村庄"
        @input="emit('split', Number($event.target.value))">
      <span class="ergou-split-caption">拖动书脊</span>
    </div>

    <div v-if="['language', 'rhythm'].includes(beat.kind)" class="ergou-camp">
      <div class="ergou-camp-floor" aria-hidden="true"></div>
      <img class="ergou-fire" :src="sceneUrl('fire')" alt="">
      <button v-for="(person, index) in camp" :key="person" class="ergou-actor ergou-prop" type="button"
        :style="{ '--actor-x': campX[index] + '%', '--actor-delay': index * -.45 + 's' }"
        :data-active="state.active === index" :data-wrong="state.wrong === index"
        :aria-label="(beat.kind === 'language' ? '试着说：' : '回应：') + bubbles[index]"
        :aria-pressed="beat.kind === 'language' ? state.active === index : undefined"
        :disabled="beat.kind === 'rhythm' && state.rhythmMode !== 'reply'"
        @click="emit('echo', index)">
        <img class="ergou-actor-body" :src="sceneUrl(person)" alt="">
        <img :key="state.active === index ? state.breath : 'idle'" class="ergou-bubble"
          :src="sceneUrl('bubble-' + ['one', 'two', 'three'][index])" alt="">
      </button>
    </div>

    <div v-if="beat.kind === 'letters'" class="ergou-mail-stage">
      <div class="ergou-mail-floor" aria-hidden="true"></div>
      <button type="button" class="ergou-prop ergou-letter-lamp" :aria-pressed="state.lit"
        :aria-label="state.lit ? '调暗营地的灯' : '点亮营地的灯'" @click="emit('lamp')">
        <img :src="sceneUrl('oil-lamp')" alt="">
      </button>
      <div class="ergou-mail-layout">
        <div class="ergou-recipients">
          <button v-for="(person, index) in recipients" :key="person.name" type="button" class="ergou-prop ergou-recipient"
            :data-recipient="person.name" :data-over="drag?.target === person.name"
            :data-matched="state.matched.includes(index)" :data-wrong="state.wrong === person.name"
            :aria-label="'把信交给' + person.name" @click="deliver(state.selected, person.name)">
            <img :src="sceneUrl(person.letterArt)" alt="">
            <span>{{ person.name }}</span>
            <img v-if="state.matched.includes(index)" class="ergou-seal" :src="sceneUrl('seal')" alt="已收到信">
          </button>
        </div>
        <div class="ergou-envelopes">
          <button v-for="(letter, index) in letters" :key="letter.to" :ref="node => { mailButtons[index] = node }"
            class="ergou-prop ergou-envelope" type="button" :disabled="state.matched.includes(index)"
            :aria-label="'查看第 ' + (index + 1) + ' 封家书'" :aria-pressed="state.selected === index"
            @pointerdown="startLetter($event, index)" @pointermove="moveLetter" @pointerup="endLetter" @pointercancel="endLetter"
            @lostpointercapture="endLetter" @dragstart.prevent @click="event => { if (!event.detail) emit('letter', index) }">
            <img :src="sceneUrl(letter.art)" alt="" draggable="false">
            <span>{{ state.matched.includes(index) ? '已送达' : '信 ' + (index + 1) }}</span>
          </button>
        </div>
      </div>
      <img v-if="drag?.moving" class="ergou-dragging-mail" :src="sceneUrl(letters[drag.index].art)"
        :style="{ left: (drag.x - drag.left) + 'px', top: (drag.y - drag.top) + 'px' }" alt="">
      <img v-if="landing && motion" :key="landing.token" class="ergou-flying-mail" :src="sceneUrl(landing.art)"
        :style="landing.style" alt="" @animationend="landing = null">
    </div>

    <div v-if="beat.kind === 'suspect'" class="ergou-archive">
      <div class="ergou-archive-note" aria-live="polite">
        <Transition name="ergou-ink" mode="out-in">
          <p v-if="state.person" :key="state.person">{{ state.person }}身上也有爷爷记得的样子。可合照里还缺了一个人。</p>
        </Transition>
      </div>
      <button v-for="person in people" :key="person.name" class="ergou-prop" type="button"
        :aria-pressed="state.person === person.name" @click="emit('person', person.name)">
        <img :src="sceneUrl(person.art)" alt=""><span>{{ person.name }}</span>
      </button>
    </div>
    <div v-if="beat.kind === 'report'" class="ergou-report">
      <img :src="sceneUrl('runner')" alt="">
    </div>

    <figcaption>{{ beat.place }}</figcaption>
  </figure>
</template>
