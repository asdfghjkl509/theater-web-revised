import { ref, watch, onBeforeUnmount } from 'vue';

export function stageVoice(props, emit) {
  const peers = new Map();
  const listening = ref(false);
  const openingMic = ref(false);
  const speaking = ref(false);
  const audio = new Audio();
  let stream, utterance, closed = false;
  const notify = text => emit('notify',text);
  function stopSpeech() {
    if (utterance) window.speechSynthesis.cancel();
    utterance = null;
    speaking.value = false;
    emit('speak',false);
  }
  function speak(text) {
    if (!window.speechSynthesis) return notify('浏览器不支持朗读');
    stopSpeech();
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'zh-CN';
    line.onstart = () => {
      if (line !== utterance) return;
      speaking.value = true;
      emit('speak',true);
    };
    line.onend = line.onerror = () => { if (line === utterance) stopSpeech(); };
    utterance = line;
    window.speechSynthesis.speak(line);
  }
  const send = (to,signal) => props.send('signal',{to,signal});
  async function signal({from,signal}) {
    try {
      if (!props.room.mic) return;
      if (signal === 'listen' || signal?.type === 'offer') {
        if (signal === 'listen' ? !stream : from !== props.room.host) return;
        peers.get(from)?.close();
        const pc = new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]});
        peers.set(from,pc);
        pc.onicecandidate = e => {
          if (e.candidate && peers.get(from) === pc) send(from,{candidate:e.candidate});
        };
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed') notify('语音连接失败，请重新收听');
        };
        if (stream) pc.addTrack(stream.getAudioTracks()[0],stream);
        else {
          pc.ontrack = e => {
            audio.srcObject = e.streams[0];
            audio.play().catch(()=>notify('请点击重新收听'));
          };
          await pc.setRemoteDescription(signal);
        }
        await pc.setLocalDescription();
        if (peers.get(from) === pc) send(from,pc.localDescription);
      } else if (signal?.type === 'answer') await peers.get(from)?.setRemoteDescription(signal);
      else if (signal?.candidate) await peers.get(from)?.addIceCandidate(signal.candidate);
      else if (signal === 'stop') {
        peers.get(from)?.close();
        peers.delete(from);
      }
    } catch { notify('语音连接失败，请重新收听'); }
  }
  watch(()=>props.room.members, members=>{
    for (const [id,pc] of peers) {
      if (members.some(member=>member.id === id && !member.expires)) continue;
      pc.close();
      peers.delete(id);
    }
  });
  function stop() {
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    audio.srcObject = null;
    listening.value = false;
    peers.forEach(pc => pc.close());
    peers.clear();
  }
  function listen() {
    if (listening.value) {
      send(props.room.host,'stop');
      stop();
    } else listening.value = !!send(props.room.host,'listen');
  }
  async function mic() {
    if (openingMic.value) return;
    stop();
    if (props.room.mic) return props.send('mic',false);
    if (!navigator.mediaDevices?.getUserMedia) return notify('请使用 HTTPS 或 localhost 打开剧场并允许麦克风访问');
    openingMic.value = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      if (closed || props.room.phase !== 'show' || !props.send('mic',true)) return stop();
      stream.getAudioTracks()[0].onended = () => { stop(); props.send('mic',false); };
    } catch {
      stop();
      return notify('请检查麦克风连接和浏览器权限');
    } finally {
      openingMic.value = false;
    }
  }
  watch(()=>props.room.mic,active => {
    if (!active) stop();
    else stopSpeech();
  });
  onBeforeUnmount(()=>{ closed = true; stop(); stopSpeech(); });
  return { signal, mic, openingMic, listen, listening, speak, speaking, stopSpeech, stop };
}
