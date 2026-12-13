import { answer } from './stageAI.js';
import manifest from '../public/assets/seat_manifest.json' with { type: 'json' };
import guide from '../src/ergouIntro.json' with { type: 'json' };
import { cues, cueAt, duration, finaleTransitionMs, groupFrame, moods, positionAt, modes, photos } from '../src/ergouScore.js';

const seatIds = new Set(manifest.seats.map(s => s.id));
const uuid = () => crypto.randomUUID();
function send(ws, data) {
  if (ws.readyState !== 1) return;
  if (ws.deserializeAttachment()?.stp) {
    const type = data.type === 'state' ? 'SNAPSHOT' : data.type.toUpperCase();
    data = { version:1, type, seq:data.seq ?? data.version ?? 0, timestamp:Date.now(), payload:data };
  }
  ws.send(JSON.stringify(data));
}

// Both Durable Objects and Vite supply sockets and a single deadline timer.
export class Ensemble {
  constructor(store, state = null) {
    this.store = store;
    this.state = state && { mode: 'video', photo: 0, person: null, ...state };
  }
  join(ws, code, event) {
    const now = Date.now();
    this.advance(now);
    if (event.action === 'create' && this.state) return '房间码重复，请重新创建';
    if (!this.state) {
      if (event.token || (event.action !== 'create' && code !== '000000')) return '房间不存在或已关闭';
      this.state = { code, created: now, phase: 'lobby', members: [], chat: [], version: 0,
        mode: 'video', photo: 0, person: null, playing: false, position: 0, updated: now, beats: 0, watched: 0 };
    }
    const room = this.state;
    let member = room.members.find(m => m.token === event.token);
    if (!member) {
      if (event.token) return '重连时间已过，请重新加入';
      if (room.phase !== 'lobby') return '本场已开演，请稍后再加入';
      if (room.members.length >= 30) return '本场已满 30 人';
      member = { id: uuid(), token: uuid(), name: String(event.name || '').trim().slice(0, 16) || '观众', seat: '', votes: {} };
      room.members.push(member);
      room.host ||= member.id;
    }
    for (const peer of this.store.sockets()) {
      if (peer.deserializeAttachment()?.id === member.id) {
        peer.serializeAttachment({});
        peer.close(4000, 'Reconnected');
      }
    }
    member.expires = 0;
    ws.serializeAttachment({ id: member.id, recent: [], stp:event.stp });
    send(ws, { type: 'joined', id: member.id, token: member.token, code });
  }
  advance(now) {
    const r = this.state;
    if (!r) return;
    r.members = r.members.filter(m => !m.expires || m.expires > now);
    if (!r.members.length) { this.state = null; return; }
    if (!r.members.some(m => m.id === r.host)) r.host = (r.members.find(m => !m.expires) || r.members[0]).id;
    if (r.phase === 'countdown' && now >= r.startAt) r.phase = 'show';
    if (r.phase === 'show' && r.playing && positionAt(r, now) >= duration) {
      const end = r.updated + (duration - r.position) * 1000;
      this.commitTime(end);
      this.finish(end);
    }
  }
  commitTime(now) {
    const r = this.state;
    if (r.playing) r.watched += Math.max(0, now - r.updated);
    r.position = positionAt(r, now);
    r.updated = now;
  }
  finish(now) {
    for (const member of this.state.members) {
      member.completedAt = now;
      member.serial = this.state.code+'-'+uuid().slice(0,6).toUpperCase();
    }
    Object.assign(this.state, { mic:false, caption:null, phase: 'finale', person: null, playing: false, ended: now });
  }
  apply(member, { action, value }, now) {
    const r = this.state;
    const node = cueAt(positionAt(r,now));
    const sharing = action === 'card' && r.phase === 'show' && member.id === r.host;
    const text = sharing && typeof value !== 'string' ? value?.text : value;
    if ((action === 'chat' || sharing) && typeof text === 'string' && text.trim()) {
      const entry = { name: member.name, text: text.trim().slice(0, sharing ? 1000 : 160), at: now, id: uuid(), node, phase: r.phase };
      if (sharing) {
        entry.kind = 'card';
        if (['video','script','compare'].includes(value.source)) entry.source=value.source;
        if (typeof value.question === 'string') entry.question = value.question.trim().slice(0,900);
        r.card = entry;
      }
      r.chat.push(entry);
      if (r.chat.length > 300) r.chat.shift();
      return;
    }
    if (r.phase === 'lobby') {
      if (action === 'seat' && seatIds.has(value)) {
        if (r.members.some(m => m !== member && m.seat === value)) return '该座位刚被选走，请换一个座位';
        Object.assign(member, { seat: value, loaded: false, ready: false });
      } else if (action === 'loaded' && member.seat) {
        member.loaded = value === true;
        member.ready = false;
      } else if (action === 'ready' && member.loaded) member.ready = value === true;
      else if (action === 'start' && r.host === member.id) {
        if (r.members.some(m => m.expires || !m.ready)) return '请等全员入座并准备就绪';
        Object.assign(r, { phase: 'countdown', startAt: now + 3000, updated: now + 3000, playing: true, audience: r.members.length });
      } else return '请先入座并等待主持人开演';
    } else if (r.phase === 'show') {
      if (action === 'letter') {
        if (member.sent) return '本场已寄出家书';
        member.sent = true;
        r.lastLetter = now;
        r.letters = (r.letters || 0) + 1;
        return;
      }
      if (action === 'vote' && r.poll && [0,1].includes(value)) {
        r.poll.votes[member.id] = value;
        return;
      }
      if (member.id === r.host) {
        if (action === 'inviteLetter') { r.invitation = now; return; }
        if (action === 'mic') { r.mic = value === true; r.caption = null; return; }
        if (action === 'poll') { r.poll = { node, votes:{} }; return; }
        if (action === 'translation' && r.mic && r.caption && r.caption.text === value?.text && typeof value.english === 'string') {
          r.caption.english = value.english.slice(0,500);
          return;
        }
        if (action === 'translation') return;
        if (action === 'caption' && r.mic && typeof value === 'string') {
          r.caption = { text:value.slice(0,300), at:now };
          r.transcript = [...(r.transcript || []),r.caption.text].slice(-60);
          return;
        }
      }
      if (action === 'reaction' && moods.includes(value)) member.votes[node] = value;
      else if (action === 'rhythm' && cues[node].rhythm && r.playing) {
        if (now - (member.beat || 0) < 160) return;
        member.beat = r.wave = now;
        r.beats++;
      } else {
        if (r.host !== member.id) return '仅主持人可控制演出';
        if (action === 'person' && (value === null || (Number.isInteger(value) && guide.people.items[value]))) {
          r.person = value;
          return;
        }
        if (action === 'photo' && r.mode === 'photos' && Number.isInteger(value) && photos[value]) {
          r.photo = value;
          return;
        }
        this.commitTime(now);
        if (action === 'groupFrame' && r.mode === 'video') {
          Object.assign(r, {position:groupFrame, playing:false, person:null});
          return;
        }
        if (r.position === groupFrame && (action === 'play' || action === 'seek')) r.person = null;
        if (action === 'mode' && typeof value === 'string' && Object.hasOwn(modes,value)) {
          if (r.mode !== value) Object.assign(r, { mode:value, playing:false, person:null });
        } else if (action === 'finish') this.finish(now);
        else if (r.mode !== 'video') return '请先切回播放视频';
        else if (action === 'play' && typeof value === 'boolean') r.playing = value;
        else if (action === 'seek' && Number.isFinite(value)) r.position = Math.max(0, Math.min(value,duration));
        else return '无效的演出操作';
      }
    } else if (r.phase === 'finale') {
      if (action === 'replay') {
        if (member.id !== r.host) return '仅主持人可重新欣赏';
        for (const viewer of r.members) {
          for (const key of ['sent','lit','clap','note','beat','completedAt','serial']) delete viewer[key];
          viewer.votes = {};
        }
        Object.assign(r, {
          letters:0, invitation:null, poll:null, card:null, caption:null, transcript:[], mic:false, phase:'countdown', mode:'video', startAt:now+3000, updated:now+3000,
          playing:true, position:0, watched:0, photo:0, beats:0, wave:0,
          ended:null, audience:r.members.length,
        });
      } else if (action === 'applause') member.clap = now;
      else if (action === 'light') {
        if (now < r.ended + finaleTransitionMs) return '请等待剧场灯光暗下';
        member.lit = true;
      }
      else if (action === 'reflection' && typeof value === 'string' && value.trim()) member.note = value.trim().slice(0, 200);
      else return '请填写感悟';
    } else return '正在倒计时';
  }
  snapshot() {
    const r = this.state;
    const members = r.members.map(({ token, lastSeq, aiTimes, ...member }) => member);
    const votes = cues.map((_,i) => moods.map(mood => members.filter(m => m.votes[i] === mood).length));
    return { ...r, members, votes, type: 'state', now: Date.now() };
  }
  publish(action, member) {
    const r = this.state;
    const times = [];
    if (r) {
      r.version++;
      const fields = {
        chat:[], reaction:[], rhythm:['beats','wave'], play:['position','updated','playing','watched','person'],
        seek:['position','updated','playing','watched','person'], caption:['caption'], translation:['caption'], mic:['mic','caption'],
        poll:['poll'], vote:['poll'], card:['card'], inviteLetter:['invitation'], letter:['letters','lastLetter'],
      };
      let delta, snapshot;
      if (Object.hasOwn(fields,action)) {
        const patch = Object.fromEntries(fields[action].map(key => [key,r[key]]));
        if (action === 'reaction') patch.votes = this.snapshot().votes;
        delta = { type:action, version:r.version, patch };
        if (action === 'chat' || action === 'card') delta.entry = r.chat.at(-1);
        if (action === 'reaction' || action === 'letter') delta.member = { id:member.id, votes:member.votes, sent:member.sent };
      }
      for (const ws of this.store.sockets()) {
        const peer = ws.deserializeAttachment();
        if (peer?.id) send(ws, peer.stp && delta ? delta : (snapshot ??= this.snapshot()));
      }
      if (r.flushAt) times.push(r.flushAt);
      for (const m of r.members) if (m.expires) times.push(m.expires);
      if (r.phase === 'countdown') times.push(r.startAt);
      else if (r.playing) times.push(r.updated + (duration - r.position) * 1000);
    }
    return this.store.save(r, Math.ceil(Math.min(...times)));
  }
  tick() {
    const r = this.state;
    const now = Date.now();
    const rhythm = r?.flushAt <= now && r.phase === 'show' && positionAt(r,now) < duration && !r.members.some(m => m.expires && m.expires <= now);
    if (r && r.flushAt <= now) delete r.flushAt;
    this.advance(now);
    return this.publish(rhythm ? 'rhythm' : undefined);
  }
  close(ws, leave = false) {
    const member = this.state?.members.find(m => m.id === ws.deserializeAttachment()?.id);
    if (!member) return;
    ws.serializeAttachment({});
    if (member.id === this.state.host) this.state.mic = false;
    member.expires = leave ? 1 : Date.now() + 25000;
    return this.tick();
  }
  message(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 16000) return ws.close(1008);
    let event;
    try { event = JSON.parse(raw); } catch { return ws.close(1008); }
    if (event?.version === 1 && Number.isSafeInteger(event.seq) && typeof event.type === 'string') {
      const action = { RESUME:'join', GROUPFRAME:'groupFrame', INVITELETTER:'inviteLetter' }[event.type] || event.type.toLowerCase();
      event = { ...event.payload, action, seq:event.seq, stp:true };
    }
    if (!event?.action) return ws.close(1008);
    const { id, code, recent, stp } = ws.deserializeAttachment() || {};
    if (code) {
      const issue = this.join(ws, code, event);
      if (issue) { send(ws, { type: 'error', message: issue }); ws.close(4404); }
      return this.publish();
    }
    const now = Date.now();
    const member = this.state?.members.find(m => m.id === id);
    if (!member) return ws.close(4404);
    const stamps = recent.filter(t => t > now - 5000);
    if (stamps.length >= 120) return send(ws,{type:'error',seq:event.seq,message:'操作过于频繁'});
    ws.serializeAttachment({ id, stp, recent: [...stamps, now] });
    if (event.action === 'leave') return this.close(ws, true);
    if (event.action === 'sync') return send(ws, { type: 'clock', echo: event.value, now });
    const { action, value, seq } = event;
    if (action === 'snapshot') return send(ws,this.snapshot());
    if (action === 'signal') {
      for (const peer of this.store.sockets()) {
        if (this.state.mic && value?.to && peer.deserializeAttachment()?.id === value.to && [id,value.to].includes(this.state.host)) {
          send(peer,{type:'signal',from:id,signal:value.signal});
        }
      }
      return;
    }
    if (action === 'ai') {
      if (!['show','finale'].includes(this.state.phase)) return send(ws,{type:'answer',seq,failed:true,text:'请等待开演'});
      member.aiTimes = (member.aiTimes || []).filter(t => t > now-60000);
      if (member.aiTimes.length >= 18) return send(ws,{type:'answer',seq,text:'请求较多，请稍后再试',failed:true});
      member.aiTimes.push(now);
      return answer(this.store.env, this.state, member, value, now).then(result => send(ws,{type:'answer',seq,...result}));
    }
    const ack = () => send(ws,{type:'ack',seq});
    if (stp && seq <= (member.lastSeq || 0)) return ack();
    const phase = this.state.phase;
    const size = this.state.members.length;
    this.advance(now);
    const changed = size !== this.state.members.length || phase !== this.state.phase;
    const issue = this.apply(member, event, now);
    if (issue) {
      send(ws, { type:'error', seq, message:issue });
      if (changed) return this.publish();
      return;
    }
    if (stp) {
      member.lastSeq = seq;
      if (action !== 'rhythm') ack();
    }
    if (changed) return this.publish();
    if (action === 'rhythm') {
      if (this.state.flushAt) return;
      this.state.flushAt = now + 200;
      return this.store.save(this.state,Math.min(this.state.flushAt,...this.state.members.map(m=>m.expires || Infinity)));
    }
    return this.publish(action, member);
  }
}
