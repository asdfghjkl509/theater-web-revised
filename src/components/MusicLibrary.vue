<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import library from '../musicLibrary.json';

const props = defineProps({ shows: Array, posterFor: Function });
const albums = computed(() => props.shows.filter(show => library[show.id]));
const album = ref(albums.value[0]);
const tracks = computed(() => library[album.value.id]);
const index = ref(0);
const current = computed(() => tracks.value[index.value]);
const player = ref();
const list = ref();
const playing = ref(false);
const error = ref('');

function selectAlbum(show) {
  if (album.value.id === show.id) return;
  player.value.pause();
  album.value = show;
  index.value = 0;
  error.value = '';
  list.value.scrollTop = 0;
}

async function playTrack(i) {
  if (i === index.value && !player.value.paused) {
    player.value.pause();
    return;
  }
  index.value = i;
  error.value = '';
  await nextTick();
  if (!player.value) return;
  list.value.children[i].scrollIntoView({ block:'nearest' });
  try {
    await player.value.play();
  } catch (err) {
    if (err.name !== 'AbortError') error.value = '播放失败，请重试或选择其他曲目。';
  }
}

function time(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
onBeforeUnmount(() => player.value?.pause());
</script>

<template>
  <nav aria-label="按剧目选择音乐">
    <button v-for="show in albums" :key="show.id" :aria-pressed="album.id===show.id" @click="selectAlbum(show)">
      {{ show.title }} <small>{{ library[show.id].length }} 首</small>
    </button>
  </nav>
  <div class="collection">
    <div class="cover">
      <img :src="posterFor(album)" :alt="album.title+'海报'">
      <div>
        <small>{{ playing ? '正在播放' : '当前选曲' }}</small>
        <h3>{{ current.title }}</h3>
      </div>
    </div>
    <div class="playlist">
      <div ref="list" class="tracks" :aria-label="album.title+'曲目'">
        <button v-for="(track,i) in tracks" :key="track.url" :aria-current="index===i ? 'true' : undefined"
          :aria-label="(index===i && playing ? '暂停' : '播放') + track.title" @click="playTrack(i)">
          <span>{{ String(i+1).padStart(2,'0') }}</span>
          <strong>{{ track.title }}</strong>
          <time>{{ time(track.seconds) }}</time>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path v-if="index===i && playing" d="M5 3h3v14H5zM12 3h3v14h-3z"/>
            <path v-else d="M5 3 17 10 5 17Z"/>
          </svg>
        </button>
      </div>
      <audio ref="player" controls preload="metadata" :src="current.url" :aria-label="current.title"
        @playing="playing=true" @pause="playing=false" @emptied="playing=false"
        @error="error='音频载入失败，请重试或选择其他曲目。'"
        @ended="index+1<tracks.length && playTrack(index+1)" />
      <p v-if="error" role="alert">{{error}}</p>
    </div>
  </div>
</template>

<style scoped>
nav{display:flex;gap:1.5em;border-bottom:1px solid #98654055;margin-bottom:1.4em}
button{transition:background-color .2s,color .2s}
nav button{padding:.5em .2em .7em;border-bottom:2px solid transparent;color:#6c503c}
nav button[aria-pressed=true]{color:var(--wine);border-color:currentColor;font-weight:700}
nav button:hover{color:var(--wine)}
small{font-size:.8em;color:#856145;font-weight:400;white-space:nowrap}
.collection{display:grid;grid-template-columns:28% 1fr;gap:5%;align-items:start}
.cover img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:6px;box-shadow:0 6px 16px #44190c35;margin-bottom:1em}
.cover h3{margin:.1em 0;color:var(--wine);font:700 1.25em/1.45 var(--font-display)}
.playlist{min-width:0}
.tracks{max-height:min(43svh,340px);overflow:auto;overscroll-behavior:contain;scrollbar-color:#a475545e transparent}
.tracks button{width:100%;display:grid;grid-template-columns:2em 1fr auto 1.25em;align-items:center;gap:.6em;padding:.7em .65em;text-align:left;border-bottom:1px solid #9b66342b}
.tracks button:hover{background:#ffffff5c}
.tracks button[aria-current]{background:#84281712;color:var(--wine)}
.tracks strong{font-weight:500}
.tracks span,time{font-size:.85em;color:#896144;font-variant-numeric:tabular-nums}
svg{width:1.15em;fill:var(--wine)}
audio{width:100%;display:block;margin-top:1em;height:46px;color-scheme:light}
p{color:var(--wine)}
@media(max-width:650px){
  nav{gap:.3em;font-size:13px;justify-content:space-between;margin-bottom:1em}
  nav small{display:block}
  .collection{display:block;font-size:14px}
  .cover{display:flex;gap:1em;align-items:center;margin-bottom:1em}
  .cover img{width:58px;margin:0}
  .tracks button{grid-template-columns:1.5em 1fr auto 1.2em;padding:.8em .3em;gap:.4em}
  .tracks{max-height:36svh}
}
</style>
