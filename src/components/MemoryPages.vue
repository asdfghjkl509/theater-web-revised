<script setup>
defineProps(['memory']);
</script>
<template>
  <div class="pages">
    <small>{{memory.date}}　·　{{memory.seat}}</small>
    <h3>{{memory.name}} 的观演手记</h3>
    <div class="counts">观演 {{memory.time}}　·　提问 {{memory.questions.length}} 次　·　圆桌 {{memory.rounds.length}} 轮</div>
    <p v-if="memory.summary" class="post">{{memory.summary}}</p>
    <p v-if="memory.note">我的感悟　{{memory.note}}</p>
    <div v-if="memory.reactions.length" class="moods"><span v-for="r in memory.reactions" :key="r.title">{{r.title}} · {{r.mood}}</span></div>
    <details v-if="memory.questions.length"><summary>我的提问</summary><p v-for="(q,i) in memory.questions" :key="i">{{q.to}}　·　{{q.question}}</p></details>
    <details v-if="memory.rounds.length"><summary>时空圆桌</summary><div v-for="(item,i) in memory.rounds" :key="i"><h4>{{item.question}}</h4><p v-for="line in item.turns" :key="line.name">{{line.name}}　{{line.text}}</p></div></details>
    <details v-if="memory.letter"><summary>家书与回信</summary><p>{{memory.letter}}</p><p v-if="memory.reply">{{memory.reply}}</p></details>
  </div>
</template>
<style scoped>
.pages{color:#502b1b;line-height:1.9;overflow-wrap:anywhere;text-align:left}
h3{font:600 1.5em var(--font-display);margin:.35em 0;color:#862c1c}
p{margin:.65em 0;white-space:pre-wrap}
.counts,small{color:#805634;font-size:.88em}
.post{border-block:1px solid #99502b55;padding:.85em 0}
.moods{display:flex;flex-wrap:wrap;gap:.45em;margin-top:1em}
span{border:1px solid #98533155;padding:.1em .45em;border-radius:4px}
details{margin-top:.8em;border-top:1px solid #98533155;padding-top:.45em}
summary{color:#842d1d;cursor:pointer}
</style>
