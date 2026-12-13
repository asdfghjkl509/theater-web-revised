// Frame 12049 of the original 30000/1001 fps recording.
export const groupFrame = 12049 * 1001 / 30000;
export const finaleTransitionMs = 7000;
export const duration = 1250.816;
export const modes = { video:'播放视频', photos:'剧照欣赏', stage:'沉浸舞台' };
export const sets = ['钢架红幕','暖光转台','剧名中桥'];
export const photos = ['entrance','bugle','seumnida','lettersHome','river','finding'];
export const moods = ['思念','温暖','悲伤','希望','感动'];

// Seconds in the live recording. Dialogue and curtain calls have no song title.
export const cues = [
  { at:0, title:'《阻击战》', rhythm:true },
  { at:87, title:'《较量》', rhythm:true },
  { at:158, title:'《我有一把枪》' },
  { at:214, title:'《伏冰卧雪》', note:'短过场 · 待核' },
  { at:224, title:'《奔涌》' },
  { at:287, title:'《家书》', quiet:true },
  { at:429, title:'返场过渡', speech:true },
  { at:442, title:'《过江》', rhythm:true },
  { at:590, title:'谢幕与演员介绍', speech:true },
  { at:749, title:'致敬与献花', speech:true },
  { at:900, title:'全场合影', speech:true },
  { at:993, title:'《我的祖国》', note:'全场合唱' },
  { at:1173, title:'致谢与散场', speech:true },
];
export function positionAt(state, now) {
  return Math.min(duration,state.position + (state.playing ? Math.max(0, now - state.updated) / 1000 : 0));
}
export function cueAt(seconds) {
  return cues.findLastIndex(cue => cue.at <= seconds);
}
