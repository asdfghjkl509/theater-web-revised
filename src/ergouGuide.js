export const sceneUrl = name => '/assets/ergou/' + name + '.webp';

const song = (file, name) => ({ name: '《' + name + '》', url: '/assets/ergou/music/' + file + '.mp3' });
export const soundtrack = {
  bugle: song('bugle', '军号'),
  contest: song('contest', '较量'),
  iceSnow: song('ice-snow', '伏冰卧雪'),
  battle: song('battle', '阻击战'),
  storm: song('storm', '暴雨将至'),
  smoke: song('smoke', '硝烟'),
  rifle: song('rifle', '我有一把枪'),
  blackSnow: song('black-snow', '黑雪'),
  seumnida: song('seumnida', '思密达'),
  lettersHome: song('letters-home', '家书'),
  finding: song('finding-li-ergou', '寻找李二狗'),
  river: song('river', '奔涌'),
  rest: song('rest', '长眠'),
  reprise: song('poem-reprise', '我曾读不懂的那首诗（再现）'),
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
  { journal: true, kind: 'pieces', scene: 'river', place: '回忆录 · 人物档案', speaker: '常卫国', line: '原来李二狗是秀儿的弟弟。他可以继续读书，也有机会出国，却选择来到了前线。' },
  { journal: true, kind: 'merge', scene: 'river', place: '记忆 · 故乡的江', speaker: '秀儿', line: '二狗，你还记得吗？小时候咱们沿着江跑，总以为江的那头还有另一个家。' },
  { journal: true, kind: 'farewell', scene: 'snow', place: '1950年冬 · 风雪中', speaker: '常卫国', line: '秀儿为了护住我，留在了那个雪夜。灯灭了，她写给母亲的信还埋在雪里。' },
  { journal: true, kind: 'viewpoints', scene: 'ridge', place: '当代 / 1950年', speaker: '常卫国', line: '我知道那个未来是什么样子。可对他来说，未来还没发生。' },
  { journal: true, kind: 'answer', scene: 'ridge', place: '1950年 · 山岭', speaker: '李二狗', line: '我也想回家，也想继续念书。可你说的那个未来，还要有人一步一步走过去。' },
  { journal: true, kind: 'last-page', scene: 'memoir', place: '当代 · 爷爷的房间', speaker: '常志胜', line: '卫国，有些人没能回来。还有一页，你替我把它听完吧。' },
  { journal: true, kind: 'roll', scene: 'return', place: '记忆 · 四连二班', speaker: '班长', line: '四连二班，集合！听见名字的，答一声到。' },
  { journal: true, kind: 'reply', scene: 'return', place: '回忆录 · 最后一页', speaker: '常卫国', line: '这一次，换我把今天的日子讲给你听。' },
  { kind: 'finale', scene: 'memoir', place: '当代 · 爷爷的房间' },
];

export const chapters = [
  { numeral: '一', title: '爷爷的委托', memory: '一本回忆录', first: 0, last: 1, color: '#e2a262',
    tracks: ['smoke'], note: '《硝烟》响起，常卫国从爷爷的台灯下走进了1950年。' },
  { numeral: '二', title: '来自1950年', memory: '一张战友合照', first: 2, last: 4, color: '#d6ac77',
    tracks: ['bugle', 'rifle', 'blackSnow'], note: '从热闹转向冷寂，常卫国眼里的战地也随唱段变了颜色。' },
  { numeral: '三', title: '奇怪的语言', memory: '一段欢笑的记忆', first: 5, last: 6, color: '#efa35f',
    tracks: ['seumnida'], note: '一个声部领唱，另一个声部用节奏或旋律接话，这就是领唱与应答。' },
  { numeral: '四', title: '战火中的家书', memory: '一组家书', first: 7, last: 9, color: '#e9b986',
    tracks: ['lettersHome', 'finding'], note: '轮唱让每个人的牵挂有了声音，而帐外一声报到改变了寻找的方向。' },
  { numeral: '五', title: '找到李二狗', memory: '一首关于未来的诗', first: 10, last: 11, color: '#f5c989',
    tracks: ['reprise', 'river'], note: '独唱写下他的理想，两段旋律在二重唱里像江水一样汇合。' },
  { numeral: '六', title: '风雪中的离别', memory: '一封未寄出的信', first: 12, last: 12, color: '#bbd2df',
    tracks: ['iceSnow', 'storm'], note: '雪下的信，让先前《家书》里对故乡的牵挂重新浮现。' },
  { numeral: '七', title: '未来的重量', memory: '一个未完成的愿望', first: 13, last: 15, color: '#e9bd89',
    tracks: ['contest', 'battle', 'rest'], note: '《长眠》的抒情唱段承接争执后的沉默。' },
  { numeral: '八', title: '来自未来的回信', memory: '一封来自未来的回信', first: 16, last: 17, color: '#ffd897',
    tracks: ['reprise'], note: '再现曲让当年关于未来的独唱，变成今天写给过去的回信。' },
];

export const lateArt = name => '/assets/ergou/late/' + name + '.webp';
export const memories = [
  { art: 'textbook', name: '一本书', note: '他本来有机会继续读书。' },
  { art: 'water', name: '故乡的江', note: '江边有他和姐姐的童年。' },
  { art: 'verse', name: '未写完的诗', note: '他把想象中的未来写进诗里。' },
];
export const snowMemories = [
  { art: 'childhood', name: '江边的童年' }, { art: 'writing', name: '灯下写给母亲的信' }, { art: 'duet', name: '姐弟共唱的旋律' },
];
export const responses = [
  { line: '我希望你能活着，亲眼看看未来。', reply: '我也想看。你再同我讲一点，未来是什么样的？' },
  { line: '我想了解你为什么作出这样的选择。', reply: '你说的那些日子，我也盼着。可对我们来说，它还在前面。' },
  { line: '我不知道该怎样选择，但我愿意听你说完。', reply: '那就再坐一会儿。等我讲完，也听听你说的未来。' },
];
export const postcards = [
  { art: 'home', name: '一盏亮着灯的家', line: '入夜后，归家的人总能望见一扇还亮着的窗。' },
  { art: 'book', name: '一本自由阅读的书', line: '今天的孩子可以坐在明亮的教室里，读自己喜欢的书。' },
  { art: 'city', name: '一座繁忙而和平的城市', line: '清晨的街道挤满了赶路的人，他们奔向自己想去的地方。' },
  { art: 'table', name: '一张团聚的餐桌', line: '傍晚，一家人可以安稳地坐在一起，吃一顿热饭。' },
];
