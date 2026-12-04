import * as T from 'three';

const programs = [
  { title: '大状王', image: 'dazhuangwang-poster.jpg', aspect: 1072 / 1420 },
  { title: '辛吉路的画材店', image: 'art-supply-shop-poster.jpg', aspect: 1258 / 1680 },
  { title: '音乐声场', aspect: 360 / 520 },
];

function musicPoster() {
  const paper = '#583239', ink = '#f1d6a2';
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 520;
  const pen = canvas.getContext('2d');
  pen.fillStyle = paper;
  pen.fillRect(0, 0, 360, 520);
  pen.strokeStyle = ink;
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.strokeRect(21, 21, 318, 478);
  pen.font = '17px Microsoft YaHei, sans-serif';
  pen.fillText('大 剧 院  ·  剧 目 展 廊', 180, 63);
  pen.lineWidth = 2;
  pen.beginPath();
  for (let i=0;i<13;i+=1) {
    pen.moveTo(49,185+i*6);
    pen.bezierCurveTo(112,80+i*13,225,330-i*7,312,170+i*7);
  }
  pen.stroke();
  pen.font = 'bold 37px SimSun, serif';
  pen.fillText('音乐声场', 180, 390);
  pen.font = '17px Microsoft YaHei, sans-serif';
  pen.fillText('音乐体验 · 筹备中', 180, 445);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function dressFoyer(model) {
  const group = new T.Group();
  group.name = '大剧院前厅展廊与休息区';
  model.add(group);
  const matte = (color, roughness=.82, metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
  const wood = matte(0x412921,.71);
  const brass = matte(0xa57b48,.46,.40);
  const leather = matte(0x633430);
  const stone = matte(0x776e5e);
  const green = matte(0x41533b);
  const fabric = matte(0x654239,.96);
  const lamp = new T.MeshBasicMaterial({color:0xffdb9d,toneMapped:false});
  const cube = new T.BoxGeometry();
  const box = (name, position, dimensions, material) => {
    const item = new T.Mesh(cube,material);
    item.name = name;
    item.position.set(...position);
    item.scale.set(...dimensions);
    group.add(item);
  };

  box('展廊胡桃木饰面',[0,3.49,15.25],[7.82,4.22,.12],wood);
  for (const y of [1.41,5.56]) box('木饰面铜收边',[0,y,15.33],[7.80,.042,.05],brass);
  for (const x of [-3.88,-1.30,1.30,3.88]) box('木饰面竖向嵌条',[x,3.49,15.33],[.033,4.10,.05],brass);
  const textures = new T.TextureLoader();
  for (const [i,x] of [-2.62,0,2.62].entries()) {
    const {title,image,aspect} = programs[i];
    box('剧目展板铜框',[x,3.42,15.39],[1.93,2.71,.10],brass);
    box('展板内框',[x,3.42,15.447],[1.85,2.63,.021],wood);
    const map = image ? textures.load('/assets/foyer/' + image) : musicPoster();
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const width = Math.min(1.79,2.48 * aspect);
    const print = new T.Mesh(new T.PlaneGeometry(width,width / aspect),
      new T.MeshBasicMaterial({map,color:image ? 0xffffff : 0xd4c4a8,toneMapped:false}));
    print.name = title + '｜门厅展板';
    print.position.set(x,3.42,15.46);
    group.add(print);
    box('展板上方灯槽',[x,4.96,15.57],[1.72,.10,.40],wood);
    box('展板暖光灯带',[x,4.899,15.66],[1.55,.024,.21],lamp);
  }

  const relief = new T.Group();
  relief.name = '二楼展廊铜质花形浮雕';
  relief.position.set(0,8.99,15.32);
  group.add(relief);
  const rim = new T.Mesh(new T.TorusGeometry(.38,.036,8,30),brass);
  relief.add(rim);
  for (let i=0;i<8;i+=1) {
    const angle = i*Math.PI/4;
    const outline = [[.39,0],[.77,.21],[1.22,0],[.77,-.21],[.39,0]].map(([x,y]) =>
      new T.Vector3(x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle),0));
    const path = new T.CatmullRomCurve3(outline);
    relief.add(new T.Mesh(new T.TubeGeometry(path,16,.031,6,false),brass));
  }

  const planter = new T.CylinderGeometry(.37,.30,.57,20);
  const leaf = new T.SphereGeometry(1,7,5);
  for (const side of [-1,1]) {
    const x = side * 10.35;
    box('休息区软垫长凳',[x,1.76,16.73],[3.12,.19,.78],leather);
    box('长凳木背板',[x,2.06,16.43],[3.12,.43,.12],wood);
    for (const dx of [-1.12,1.12]) box('长凳铜脚',[x+dx,1.45,16.73],[.10,.42,.62],brass);
    box('休息区织物地垫',[x,1.247,16.98],[3.83,.014,2.04],fabric);
    for (const edge of [-1,1]) box('地垫编织边',[x,1.257,16.98+edge*.93],[3.64,.006,.034],brass);
    const column = side * 7.28;
    box('门侧木饰柱',[column,3.13,15.31],[.25,3.8,.20],wood);
    box('门侧铜壁灯',[column,3.59,15.46],[.29,1.03,.14],brass);
    box('壁灯磨砂罩',[column,3.59,15.55],[.155,.81,.12],lamp);
    const plantX = side*8.28;
    const pot = new T.Mesh(planter,stone);
    pot.position.set(plantX,1.513,16.08);
    group.add(pot);
    for (let i=0;i<13;i+=1) {
      const a=i*2.39996;
      const item = new T.Mesh(leaf,green);
      item.position.set(plantX+Math.cos(a)*.23,2.02+(i%5)*.15,16.08+Math.sin(a)*.25);
      item.scale.set(.082,.34-i%4*.043,.040);
      item.rotation.set(Math.sin(a)*.88,a,Math.cos(a)*.9);
      group.add(item);
    }
  }
  for (const x of [-5.68,0,5.68]) {
    box('门厅铜边顶灯',[x,5.675,16.54],[3.51,.14,.45],brass);
    box('门厅磨砂顶灯板',[x,5.593,16.54],[3.26,.027,.32],lamp);
  }
}