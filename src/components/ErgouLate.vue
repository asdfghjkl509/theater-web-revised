<script setup>
import { ref } from 'vue';
import { lateArt, letters, memories, people, postcards, responses, sceneUrl, snowMemories } from '../ergouGuide';
import './ergou-late.css';
defineProps({ kind: String });
const emit = defineEmits(['ready', 'letter', 'response']);
const pieces = ref([]), river = ref(0), snow = ref(0), recovered = ref(false);
const side = ref(50), visited = ref([]), answer = ref(null), closed = ref(false), roll = ref([]);
const card = ref(null), note = ref(''), feedback = ref('');
const movingPiece = ref(null);
const cast = [...people, { name: '李二狗', art: 'ergou', late: true }];
const xiuLetter = letters.find(item => item.to === '秀儿');
let drag;
let suppressClick = false;
function place(index) {
  if (!memories[index] || pieces.value.includes(index)) return;
  pieces.value.push(index);
  const done = pieces.value.length === memories.length;
  feedback.value = done ? '怎样才能让他活着看到未来？' : memories[index].note;
  emit('ready', done);
}
function brush() { snow.value = Math.min(snow.value + 1, snowMemories.length); }
function start(event, mode, index) {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0, mode, index };
  event.currentTarget.setPointerCapture(event.pointerId);
}
function move(event) {
  if (event.pointerId !== drag?.id) return;
  drag.distance += Math.hypot(event.clientX - drag.x, event.clientY - drag.y);
  drag.x = event.clientX;
  drag.y = event.clientY;
  if (drag.mode === 'snow' && drag.distance > 30) {
    drag.distance %= 30;
    suppressClick = true;
    brush();
  }
  if (drag.mode === 'piece' && drag.distance > 10) movingPiece.value = { index: drag.index, x: drag.x, y: drag.y };
}
function stop(event) {
  if (event.pointerId !== drag?.id) return;
  const { mode, index, distance } = drag;
  drag = null;
  movingPiece.value = null;
  if (mode !== 'piece' || distance < 10) return;
  suppressClick = true;
  if (event.type === 'pointerup' && document.elementFromPoint(event.clientX, event.clientY)?.closest('.late-dossier')) place(index);
}
function tap(action) {
  if (!suppressClick) action();
  suppressClick = false;
}
function join(value) {
  river.value = Number(value);
  emit('ready', river.value >= 90);
}
function view(value) {
  side.value = Number(value);
  const id = value <= 35 ? 'today' : value >= 65 ? 'past' : null;
  if (id && !visited.value.includes(id)) visited.value.push(id);
  emit('ready', visited.value.length === 2);
}
function restore(name) {
  if (!roll.value.includes(name)) roll.value.push(name);
  emit('ready', roll.value.length === cast.length);
}
function updateLetter() {
  emit('letter', ['亲爱的李二狗：', card.value?.line, note.value.trim(), '来自今天的常卫国'].filter(Boolean).join('\n\n'));
  emit('ready', !!card.value || !!note.value.trim());
}
</script>

<template>
  <div class="ergou-late" :data-kind="kind">
    <div class="journal-art" aria-hidden="true">
      <div class="journal-glow"></div>
      <img v-if="kind === 'merge'" class="journal-land" :src="lateArt('watercolor_river')" alt="">
    </div>
    <div v-if="kind === 'pieces'" class="late-case" :data-count="pieces.length">
      <div class="late-pieces">
        <button v-for="(piece, index) in memories" :key="piece.art" type="button" class="late-prop"
          :disabled="pieces.includes(index)" @pointerdown="start($event, 'piece', index)" @pointermove="move"
          @pointerup="stop" @pointercancel="stop" @lostpointercapture="stop" @click="tap(() => place(index))">
          <img :src="lateArt(piece.art)" alt="" draggable="false"><span>{{ piece.name }}</span>
        </button>
      </div>
      <div class="late-dossier" :style="{ '--restore': pieces.length / memories.length }">
        <strong>李二狗 · 人物档案</strong><p>归位 {{ pieces.length }} / {{ memories.length }}</p>
        <img v-for="index in pieces" :key="index" :src="lateArt(memories[index].art)" alt="">
      </div>
      <p class="late-note" aria-live="polite">{{ feedback || '拖动碎片放入档案，也可以点选碎片。' }}</p>
      <img v-if="movingPiece" class="late-moving-piece" :src="lateArt(memories[movingPiece.index].art)" alt=""
        :style="{ left: movingPiece.x + 'px', top: movingPiece.y + 'px' }">
    </div>

    <div v-else-if="kind === 'merge'" class="late-spread late-river" :data-merged="river >= 90" :style="{ '--join': river / 100 }">
      <div class="late-river-bank"><img :src="lateArt('sister-bank')" alt="秀儿"></div>
      <div class="late-river-bank"><img :src="lateArt('brother-bank')" alt="李二狗"></div>
      <img class="river-thread" :src="lateArt('stream')" alt="">
      <div class="late-river-light" aria-hidden="true"></div>
      <label class="late-slider">让两段记忆汇合<input type="range" min="0" max="100" :value="river" @input="join($event.target.value)"></label>
      <p v-if="river >= 90" class="late-note" role="status">常卫国：1953年7月27日会停战。二狗，你一定要活到那一天。</p>
    </div>

    <div v-else-if="kind === 'farewell'" class="late-snow" :data-depth="snow">
      <div class="late-flakes" aria-hidden="true"></div>
      <img class="winter-walk" :src="lateArt('snow-walk')" alt="">
      <img class="winter-soldier" :src="lateArt('snow-soldier')" alt="">

      <div class="late-snow-memories">
        <figure v-for="(item, index) in snowMemories" :key="item.art" :data-uncovered="index < snow">
          <img :src="lateArt(item.art)" alt=""><figcaption>{{ index < snow ? item.name : '' }}</figcaption>
        </figure>
      </div>
      <button v-if="!recovered" class="late-prop late-snow-letter" :data-cleared="snow === snowMemories.length" type="button"
        @pointerdown="start($event, 'snow')" @pointermove="move" @pointerup="stop" @pointercancel="stop"
        @click="tap(snow < snowMemories.length ? brush : () => { recovered = true; emit('ready', true) })">
        <img :src="lateArt(snow === snowMemories.length ? 'snow-letter' : 'frosted-mail')" alt="" draggable="false"><span>{{ snow === snowMemories.length ? '拾起未寄出的信' : '轻轻拨开积雪' }}</span>
      </button>
      <blockquote v-else class="late-note late-recovered" aria-live="polite">秀儿：{{ xiuLetter.text }}</blockquote>
    </div>

    <div v-else-if="kind === 'viewpoints'" class="late-spread late-perspectives" :style="{ '--lean': (side - 50) / 50 }">
      <button class="late-prop" type="button" :aria-pressed="side <= 35" @click="view(0)">
        <img v-for="photo in ['classroom','street','family','city']" :key="photo" :src="lateArt(photo)" alt=""><span>常卫国 · 当代</span>
      </button>
      <button class="late-prop" type="button" :aria-pressed="side >= 65" @click="view(100)">
        <img v-for="photo in ['school','friends','parents','tomorrow']" :key="photo" :src="lateArt(photo)" alt=""><span>李二狗 · 1950年</span>
      </button>
      <label class="late-slider">拖动书脊，听两个人的心声<input type="range" min="0" max="100" :value="side" @input="view($event.target.value)"></label>
      <p class="late-note" aria-live="polite">{{ side <= 35 ? '我想让你活下来。你还没见过那样明亮的教室。' : side >= 65 ? '我也想念书，想回家。可明天还要由今天的人走出来。' : '同一个未来，两个人望向不同的方向。' }}</p>
    </div>
    <div v-else-if="kind === 'answer'" class="late-answers">
      <div class="answer-scene">
        <img :src="lateArt('weiguo')" alt="常卫国">
        <img :src="lateArt('li')" alt="李二狗" :data-listening="answer !== null">
      </div>
      <p class="answer-line" aria-live="polite">{{ answer === null ? '你的回答是什么？' : responses[answer].line }}</p>
      <div class="answer-options" role="group" aria-label="选择你的回答">
        <button v-for="(response,index) in responses" :key="response.line" type="button"
          :aria-label="response.line" :aria-pressed="answer === index" @click="answer = index; emit('response', response.reply); emit('ready', true)">
          <img :src="lateArt('choice-' + 'abc'[index])" alt="">
        </button>
      </div>
    </div>
    <div v-else-if="kind === 'last-page'" class="late-close">
      <img :src="closed ? sceneUrl('closed-book') : lateArt('roll-photo')" alt="回忆录">
      <button type="button" :aria-pressed="closed" @click="closed = !closed; emit('ready', !closed)">{{ closed ? '重新打开回忆录' : '暂时合上回忆录' }}</button>
      <p v-if="closed" class="late-note" role="status">爷爷：还有最后一段。听完再合上吧。</p>
    </div>
    <div v-else-if="kind === 'roll'" class="late-roll" :style="{ '--restore': roll.length / cast.length }">
      <img class="late-roll-photo" :src="lateArt('roll-photo')" alt="四连二班合照" :style="{ '--restore': roll.length / cast.length }">
      <div class="late-roll-people">
        <button v-for="person in cast" :key="person.name" class="late-prop" type="button" :aria-pressed="roll.includes(person.name)"
          :disabled="person.late && roll.length < cast.length - 1" @click="restore(person.name)">
          <img :src="person.late ? lateArt(person.art) : sceneUrl(person.art)" alt=""><span>{{ person.name }}</span>
        </button>
      </div>
      <p class="late-note" aria-live="polite">{{ roll.length ? roll.at(-1) + '：到。' : '点按名字，将战友放回合照。' }}</p>
    </div>
    <div v-else-if="kind === 'reply'" class="late-postcard">
      <p class="journal-reunion">四连二班 · 集合</p>

      <h3>写下你的回信</h3>
      <div class="late-card-options">
        <button v-for="item in postcards" :key="item.art" class="late-prop" type="button" :aria-pressed="card?.art === item.art"
          @click="card = item; updateLetter()"><img :src="lateArt(item.art)" alt=""><span>{{ item.name }}</span></button>
      </div>
      <div class="late-writing" :data-written="!!note">
        <p>亲爱的李二狗：</p><p v-if="card">{{ card.line }}</p>
        <label>给他们写一句话<textarea v-model="note" rows="2" maxlength="180" placeholder="也可以留白" @input="updateLetter"></textarea></label>
      </div>
    </div>
  </div>
</template>
