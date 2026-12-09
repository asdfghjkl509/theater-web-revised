<script setup>
import { onMounted, onUnmounted, ref } from 'vue';

const props = defineProps({ venue: { type: String, default: 'small' }, room: { type: String, default: '' } });
const emit = defineEmits(['close', 'joined']);
const dialog = ref(null);
const name = ref('');
const code = ref(props.room);
const status = ref('');
const busy = ref(false);
let request;

onMounted(() => dialog.value.showModal());
onUnmounted(() => request?.abort());

async function submit(create) {
  if (busy.value) return;
  const room = code.value.trim().toUpperCase();
  if (!create && !/^[0-9A-F]{6}$/.test(room)) {
    status.value = '请输入六位房间号';
    return;
  }
  status.value = '';
  busy.value = true;
  const controller = request = new AbortController();
  const path = create ? '/api/rooms' : '/api/rooms/' + room + '/join';
  const send = async () => {
    const response = await fetch(path, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.value, work: props.venue === 'grand' ? 'trial' : 'shop' }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.token) throw new Error(typeof body.detail === 'string' ? body.detail : '暂时无法连接房间，请重试');
    return body;
  };
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : props.venue === 'grand' ? 680 : 820;
  const motion = new Promise(resolve => setTimeout(resolve, duration));
  try {
    const [result] = await Promise.allSettled([send(), motion]);
    if (result.status === 'rejected') throw result.reason;
    if (!controller.signal.aborted) emit('joined', result.value);
  } catch (error) {
    if (!controller.signal.aborted) {
      status.value = error.message;
      busy.value = false;
    }
  }
}
</script>

<template>
  <Teleport to="body">
  <dialog ref="dialog" class="room-entry" :data-venue="venue" aria-label="多人实时共赏"
    @cancel.prevent="emit('close')" @click.self="emit('close')">
    <form class="room-entry-form stage-enter" @submit.prevent="submit(false)">
      <img class="room-entry-ornament" :class="{ moving: busy }" alt="" aria-hidden="true"
        :src="venue === 'grand' ? (busy ? '/assets/grand-entrance/guide-dragonfly-flight.webp' : '/assets/grand-entrance/guide-dragonfly-rest.webp') : '/assets/shop/guide-ginkgo.png'">
      <button type="button" class="stage-button room-entry-close" data-variant="quiet" aria-label="关闭" @click="emit('close')"></button>
      <label>昵称<input v-model="name" maxlength="24" placeholder="观众" autocomplete="nickname" autofocus></label>
      <label>房间号<input v-model.trim="code" maxlength="6" placeholder="输入六位房间号" autocomplete="off" spellcheck="false"></label>
      <div class="room-entry-actions">
        <button class="stage-button" type="submit" :disabled="busy">加入房间</button>
        <button class="stage-button" data-variant="solid" type="button" :disabled="busy" @click="submit(true)">创建共赏房间</button>
      </div>
      <p v-if="status" class="room-entry-status" role="status">{{ status }}</p>
    </form>
  </dialog>
  </Teleport>
</template>

<style scoped>
.room-entry {
  --entry-glass: linear-gradient(150deg, #c7af863d, #211b17c2 54%, #120f0fe8);
  --entry-border: #f9e5b45c;
  border: 0;
  padding: 0;
  width: min(390px, calc(100% - 32px));
  max-height: calc(100% - 24px);
  overflow: visible;
  background: transparent;
  color: #fff2da;
}
.room-entry[data-venue='grand'] {
  --entry-glass: linear-gradient(155deg, #d2dfd238, #101a19b3 52%, #0a1113d9);
  --entry-border: #f9e5b44d;
}
.room-entry::backdrop { background: #05050728; }
.room-entry-form {
  position: relative;
  display: grid;
  gap: 14px;
  padding: 28px 22px 22px;
  border: 1px solid var(--entry-border);
  border-radius: 16px;
  background: var(--entry-glass);
  backdrop-filter: blur(13px) saturate(.9);
  box-shadow: 0 18px 58px #02050780, inset 0 1px #fff1cc26;
}
.room-entry label { display: grid; gap: 5px; font-size: 13px; }
.room-entry input {
  width: 100%; min-width: 0; padding: 9px 11px;
  border: 1px solid #fff1cc42; border-radius: 7px; background: #08070955;
}
.room-entry input::placeholder { color: #d4c4ad; }
.room-entry-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.room-entry-actions button { padding: 9px 5px; white-space: nowrap; }
.room-entry-close {
  position: absolute;
  inset: 7px 8px auto auto;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
}
.room-entry-close::before,
.room-entry-close::after {
  content: '';
  grid-area: 1 / 1;
  width: 12px;
  height: 1.5px;
  border-radius: 1px;
  background: currentColor;
  rotate: 45deg;
}
.room-entry-close::after { rotate: -45deg; }
.room-entry-status { margin: 0; color: var(--brass-300); }
.room-entry-ornament { position: absolute; z-index: 1; top: -46px; left: 23px; width: 69px; height: 54px; object-fit: contain; pointer-events: none; filter: drop-shadow(0 4px 8px #060403aa); }
[data-venue='grand'] .room-entry-ornament { left: 17px; width: 100px; }
[data-venue='grand'] .moving { animation: room-dragonfly 680ms cubic-bezier(.42,.08,.62,1) both; }
[data-venue='small'] .moving { animation: room-ginkgo 820ms ease-in-out both; }
@keyframes room-dragonfly {
  28% { transform: translate(36px,-32px) rotate(-15deg) scaleY(.87); }
  54% { transform: translate(98px,-46px) rotate(2deg) scaleY(1.13); }
  77% { transform: translate(151px,-77px) rotate(-23deg) scaleY(.86); }
  100% { transform: translate(215px,-116px) rotate(-30deg) scale(.55); opacity: 0; }
}
@keyframes room-ginkgo {
  30% { transform: translate(24px,24px) rotate(27deg); }
  63% { transform: translate(-9px,73px) rotate(-24deg); }
  100% { transform: translate(27px,145px) rotate(49deg) scale(.76); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) { .room-entry .moving { animation: none; } }
</style>
