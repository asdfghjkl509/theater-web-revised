import manifest from '../public/assets/seat_manifest.json' with { type: 'json' };
import guide from '../src/ergouIntro.json' with { type: 'json' };
import { cues, cueAt, duration, finaleTransitionMs, groupFrame, moods, positionAt, modes, photos } from '../src/ergouScore.js';

const seatIds = new Set(manifest.seats.map(s => s.id));
const uuid = () => crypto.randomUUID();
function send(ws, data) {
  if (ws.readyState === 1) ws.send(JSON.stringify(data));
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
    ws.serializeAttachment({ id: member.id, recent: [] });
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
    Object.assign(this.state, { phase: 'finale', person: null, playing: false, ended: now });
  }
  apply(member, { action, value }, now) {
    const r = this.state;
    const node = cueAt(positionAt(r,now));
    if (action === 'chat' && typeof value === 'string' && value.trim()) {
      r.chat.push({ name: member.name, text: value.trim().slice(0, 160), at: now, id: uuid(), node, phase: r.phase });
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
          for (const key of ['lit','clap','note','beat','completedAt','serial']) delete viewer[key];
          viewer.votes = {};
        }
        Object.assign(r, {
          phase:'countdown', mode:'video', startAt:now+3000, updated:now+3000,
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
    const members = r.members.map(({ token, ...member }) => member);
    const votes = cues.map((_,i) => moods.map(mood => members.filter(m => m.votes[i] === mood).length));
    return { ...r, members, votes, type: 'state', now: Date.now() };
  }
  publish() {
    const r = this.state;
    const times = [];
    if (r) {
      r.version++;
      const snapshot = this.snapshot();
      for (const ws of this.store.sockets()) if (ws.deserializeAttachment()?.id) send(ws, snapshot);
      for (const m of r.members) if (m.expires) times.push(m.expires);
      if (r.phase === 'countdown') times.push(r.startAt);
      else if (r.playing) times.push(r.updated + (duration - r.position) * 1000);
    }
    return this.store.save(r, Math.ceil(Math.min(...times)));
  }
  tick() {
    this.advance(Date.now());
    return this.publish();
  }
  close(ws, leave = false) {
    const member = this.state?.members.find(m => m.id === ws.deserializeAttachment()?.id);
    if (!member) return;
    ws.serializeAttachment({});
    member.expires = leave ? 1 : Date.now() + 25000;
    return this.tick();
  }
  message(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 2048) return ws.close(1008);
    let event;
    try { event = JSON.parse(raw); } catch { return ws.close(1008); }
    if (!event?.action) return ws.close(1008);
    const { id, code, recent } = ws.deserializeAttachment() || {};
    if (code) {
      const issue = this.join(ws, code, event);
      if (issue) { send(ws, { type: 'error', message: issue }); ws.close(4404); }
      return this.publish();
    }
    const now = Date.now();
    const member = this.state?.members.find(m => m.id === id);
    if (!member) return ws.close(4404);
    const stamps = recent.filter(t => t > now - 5000);
    if (stamps.length >= 45) return;
    ws.serializeAttachment({ id, recent: [...stamps, now] });
    if (event.action === 'leave') return this.close(ws, true);
    if (event.action === 'sync') return send(ws, { type: 'clock', echo: event.value, now });
    this.advance(now);
    const issue = this.apply(member, event, now);
    if (issue) send(ws, { type: 'error', message: issue });
    return this.publish();
  }
}
