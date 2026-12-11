export const sceneUrl = name => '/assets/ergou/' + name + '.webp';

const song = (file, name) => ({ name: '《' + name + '》', url: '/assets/ergou/music/' + file + '.mp3' });
export const soundtrack = {
  smoke: song('smoke', '硝烟'),
  rifle: song('rifle', '我有一把枪'),
  blackSnow: song('black-snow', '黑雪'),
  seumnida: song('seumnida', '思密达'),
  lettersHome: song('letters-home', '家书'),
  finding: song('finding-li-ergou', '寻找李二狗'),
};

export const clues = [
  { key: '姓名', value: '李二狗' },
  { key: '部队', value: '四连二班' },
  { key: '年代', value: '1950年' },
];

export const people = [
  { name: '大个', art: 'tall', letterArt: 'reading', left: 23, top: 50, note: '新婚不久。说起小芳的时候，他先低下了头。' },
  { name: '常志胜', art: 'young', left: 47, top: 49, note: '他一抬眼，常卫国就认出了窗边的爷爷。' },
  { name: '小四川', art: 'sichuan', letterArt: 'writer', left: 72, top: 47, note: '操着一口乡音，惦记家里的娘。' },
  { name: '秀儿', art: 'xiu', letterArt: 'xiu', left: 60, top: 35, note: '揣着给母亲的话，想把这里的日子一件件说给她听。' },
];

export const letters = [
  { to: '大个', art: 'mail', text: '小芳，算起来，咱们成亲才没多久。回家以后，我还有好多话想跟你讲。' },
  { to: '小四川', art: 'mail-reverse', text: '娘，家里凉了就添件衣裳。我在这边吃得好，您莫惦记。' },
  { to: '秀儿', art: 'scored-mail', text: '妈妈，我已经到了前线。这里每天发生的事，我想写给您慢慢看。' },
];

export const beats = [
  { kind: 'cover', scene: 'desk', place: '当代 · 爷爷的房间', speaker: '常志胜', line: '卫国，爷爷年纪大了。可还有一个人，我一直想找到他。' },
  { kind: 'dust', scene: 'opened-desk', place: '当代 · 回忆录', speaker: '常卫国', line: '这本书里，有一个名字快看不清了。' },
  { kind: 'arrival', scene: 'company', place: '1950年 · 四连二班', speaker: '常卫国', line: '书里响起一阵军号。等我再抬头，一群穿棉军装的人正看着我。' },
  { kind: 'portraits', scene: 'company', place: '1950年 · 四连二班的合照', speaker: '常卫国', line: '七十年前的爷爷，会站在合照的哪里？' },
  { kind: 'village', scene: 'company', place: '1950年 · 村庄外', speaker: '常卫国', line: '刚才还听得见笑声。可当我翻过这一页，才看见他们脚下的村庄。' },
  { kind: 'language', scene: 'chorus', place: '1950年 · 篝火旁', speaker: '四连二班', line: '你刚才说的是鱼，还是一碗面？再说一遍，大家都学学。' },
  { kind: 'rhythm', scene: 'chorus-set', place: '1950年 · 篝火旁', speaker: '四连二班', line: '先听我们领一句。轮到你时，照刚才亮过的顺序接话。' },
  { kind: 'letters', scene: 'letters-set', place: '1950年 · 灯下', speaker: '秀儿', line: '卫国，你替我们写几封家书吧。灯还亮着，叫他们先说。' },
  { kind: 'suspect', scene: 'letters', place: '1950年 · 帐篷里', speaker: '常卫国', line: '信都写好了。我再摊开寻人档案，却发现爷爷说的那些好，我在他们每个人身上都见过。' },
  { kind: 'report', scene: 'letters', place: '1950年 · 帐篷外', speaker: '帐外的声音', line: '新兵李二狗，前来报到！' },
];

export const chapters = [
  { numeral: '一', title: '爷爷的委托', memory: '一本回忆录', first: 0, last: 1, color: '#e2a262',
    tracks: ['smoke'], note: '台灯下的当下与书页里的1950年，由《硝烟》和《过江》接在一起。' },
  { numeral: '二', title: '来自1950年', memory: '一张战友合照', first: 2, last: 4, color: '#d6ac77',
    tracks: ['rifle', 'blackSnow'], note: '从热闹转向冷寂，常卫国眼里的战地也随唱段变了颜色。' },
  { numeral: '三', title: '奇怪的语言', memory: '一段欢笑的记忆', first: 5, last: 6, color: '#efa35f',
    tracks: ['seumnida'], note: '一个声部领唱，另一个声部用节奏或旋律接话，这就是领唱与应答。' },
  { numeral: '四', title: '战火中的家书', memory: '一组家书', first: 7, last: 9, color: '#e9b986',
    tracks: ['lettersHome', 'finding'], note: '轮唱让每个人的牵挂有了声音，而帐外一声报到改变了寻找的方向。' },
];
