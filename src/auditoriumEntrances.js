import * as T from 'three';

export const MAIN_AISLE_X = 5.685;
const BALCONY_AISLE_X = 16.28;
const PARTITION_Z = 15;
export const MAIN_ENTRY_Z = 15.24;

export function createDoor(parent, name, x, z, bottom, height, halfWidth, { panel, frame, handle }) {
  const pivots = [-1, 1].map(side => {
    const pivot = new T.Group();
    pivot.name = name + (side < 0 ? ' 左扇' : ' 右扇');
    pivot.position.set(x + side * halfWidth, bottom, z);
    parent.add(pivot);
    const width = halfWidth - .038;
    const middle = -side * width / 2;
    box(pivot, '门扇面板',[middle,height*.5,0],[width-.22,height-.24,.09],panel);
    for (const y of [.10,height-.10]) box(pivot,'门扇横框',[middle,y,0],[width,.18,.15],frame);
    for (const dx of [.09,width-.09]) box(pivot,'门扇竖框',[-side*dx,height*.5,0],[.16,height,.15],frame);
    box(pivot,'门扇中部横框',[middle,height*.48,-.012],[width,.095,.15],frame);
    box(pivot,'黄铜门拉手',[-side*(width-.25),height*.45,.16],[.055,.39,.11],handle);
    return pivot;
  });
  return open => {
    pivots[0].rotation.y = open * 1.68;
    pivots[1].rotation.y = -open * 1.68;
  };
}

function box(group, name, center, size, material) {
  const mesh = new T.Mesh(new T.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...center);
  group.add(mesh);
  return mesh;
}

export function buildAuditoriumEntrances(model) {
  const group = new T.Group();
  group.name = '观众厅主层与楼座后排入口';
  model.add(group);
  const wood = new T.MeshStandardMaterial({color:0x4c2d24, roughness:.82});
  const frame = new T.MeshStandardMaterial({color:0x704c37, roughness:.62});
  const handle = new T.MeshStandardMaterial({color:0xb29862, roughness:.43, metalness:.4});
  const steps = new T.MeshStandardMaterial({color:0x3a3533, roughness:.93});
  const galleryRail = new T.MeshStandardMaterial({color:0x637374, roughness:.2, transparent:true, opacity:.34, depthWrite:false});

  const panel = new T.MeshStandardMaterial({color:0x3c2b26, roughness:.77});
  const skins = {panel,frame,handle};
  const originalSign = model.getObjectByName('FOYER_Auditorium_Sign');
  const panelTexture = model.getObjectByName('04_FOYER17')?.material;
  const partition = panelTexture?.map ? panelTexture : wood;
  for (const name of ['04_FOYER0','04_FOYER1','04_FOYER2','04_FOYER9','04_FOYER10','04_FOYER16','04_FOYER17',
    'FOYER_DoorHeader','FOYER_Auditorium_Door_0_Lintel','FOYER_Auditorium_Sign','FOYER_Gallery_Back',
    'FOYER_Gallery_Glass_-20','WEB_Batch_04_FOYER_PBR_ChampagneMetal','SEATING_RearDoorBridge','SEATING_RearThreshold']) {
    const object = model.getObjectByName(name);
    if (object) object.visible = false;
  }

  function intervals(cuts, min, max, draw) {
    let left = min;
    for (const [a,b] of cuts) { draw(left,a); left=b; }
    draw(left,max);
  }
  function band(name, bounds, y, h, z, depth, surface) {
    const [left,right] = bounds;
    box(group,name,[(left+right)/2,y,z],[right-left,h,depth],surface);
  }
  function centeredCuts(centers, width) {
    return centers.map(x => [x-width/2,x+width/2]);
  }

  const mainCenters = [-MAIN_AISLE_X, MAIN_AISLE_X];
  const balconyCenters = [-BALCONY_AISLE_X, BALCONY_AISLE_X];
  const cuts = centeredCuts([...mainCenters,...balconyCenters].sort((a,b)=>a-b),2.26);
  intervals(cuts,-28,28,(a,b)=>band('观众厅后墙',[a,b],4.465,15.87,PARTITION_Z,.36,partition));
  for (const [centers, sill, lintel] of [[mainCenters,1.21,3.78],[balconyCenters,5.98,8.62]]) {
    for (const x of centers) {
      const bounds = [x-1.13,x+1.13];
      band('门洞下方封板',bounds,(-3.47+sill)/2,sill+3.47,PARTITION_Z,.36,partition);
      band('门洞上方封板',bounds,(12.4+lintel)/2,12.4-lintel,PARTITION_Z,.36,partition);
    }
  }
  band('二楼门厅楼板',[-28,28],5.92,.36,16.30,2.60,steps);
  band('二楼栏板',[-20,20],6.46,.68,17.56,.055,galleryRail);
  band('二楼栏板扶手',[-20,20],6.84,.065,17.56,.09,handle);
  for (let x=-19.74;x<20;x+=1.42) box(group,'二楼栏板立柱',[x,6.46,17.56],[.055,.76,.08],handle);

  function casing(name, x, z, bottom, span) {
    for (const side of [-1,1]) box(group,name+' 门柱',[x+side*1.10,bottom+span*.5,z],[.14,span,.27],frame);
    box(group,name+' 门楣',[x,bottom+span,z],[2.36,.14,.28],frame);
  }
  function label(name, x, y, z) {
    if (!originalSign) return;
    const copy = originalSign.clone();
    copy.name = name;
    copy.position.set(x,y,z);
    copy.visible = true;
    group.add(copy);
  }
  const mainDoors = mainCenters.map(x=>{
    casing('一楼后排入口',x,MAIN_ENTRY_Z,1.22,2.53);
    label('一楼观众厅标牌',x,4.04,MAIN_ENTRY_Z+.13);
    const door = createDoor(group,'一楼后排过道门',x,MAIN_ENTRY_Z,1.22,2.46,1.05,skins);
    box(group,'一楼平接后排门槛',[x,1.157,14.92],[2.26,.142,1.15],steps);
    return door;
  });

  const balconyDoors = balconyCenters.map(x => {
    casing('二楼后排入口',x,PARTITION_Z+.23,6.10,2.45);
    label('二楼观众厅标牌',x,8.83,PARTITION_Z+.39);
    box(group,'二楼后排续接平台',[x,5.99,13.98],[2.27,.22,2.42],steps);
    return createDoor(group,'二楼后排过道门',x,PARTITION_Z+.22,6.10,2.38,1.05,skins);
  });
  return {
    setSeatDoor(level, x, progress) {
      const doors = [mainDoors, balconyDoors];
      const side = x < 0 ? 0 : 1;
      doors.forEach((pair, index) => pair.forEach((open, doorSide) => {
        open(level === index && doorSide === side ? progress : 0);
      }));
    },
    updateMainDoor(z) {
      mainDoors[1](1-T.MathUtils.smoothstep(z,MAIN_ENTRY_Z+2.0,MAIN_ENTRY_Z+7.8));
    },
  };
}