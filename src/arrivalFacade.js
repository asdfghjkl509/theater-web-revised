import * as T from 'three';
import { createDoor } from './auditoriumEntrances';
import { layStonePlaza } from './stonePlaza';
import { addEntranceTrees } from './entranceTrees';

const ENTRY_Z = 29.50;



export function dressArrival(model) {
  const details = new T.Group();
  details.name = '大剧院入口与立面细节';
  model.add(details);
  const material = (color, roughness = .82, metalness = 0) => new T.MeshStandardMaterial({color, roughness, metalness});
  const walnut = material(0x4a291f);
  const timber = material(0x6d3726);
  const copper = material(0x9d5736, .68, .18);
  const charcoal = material(0x303535, .7, .16);
  const bronze = material(0x74563d, .49, .42);
  const brass = material(0xb08a55, .38, .48);
  const slate = material(0x535554);
  const soil = material(0x353127);
  const light = new T.MeshBasicMaterial({color:0xffd7a1, toneMapped:false});
  const glazing = new T.MeshStandardMaterial({color:0x507273, roughness:.22, metalness:.15, transparent:true, opacity:.28, depthWrite:false});
  const doorPanel = material(0x392721);
  const unit = new T.BoxGeometry();
  const position = new T.Object3D();
  const box = (name, center, size, surface, parent = details) => {
    const mesh = new T.Mesh(unit, surface);
    mesh.name = name;
    mesh.position.set(...center);
    mesh.scale.set(...size);
    parent.add(mesh);
    return mesh;
  };
  function series(name, pieces, surface, geometry = unit) {
    const mesh = new T.InstancedMesh(geometry, surface, pieces.length);
    mesh.name = name;
    pieces.forEach(({center, size, color}, i) => {
      position.position.set(...center);
      position.scale.set(...size);
      position.updateMatrix();
      mesh.setMatrixAt(i, position.matrix);
      if (color) mesh.setColorAt(i, new T.Color(color));
    });
    details.add(mesh);
  }
  const piece = (center,size,color) => ({center,size,color});

  // Keep the existing architecture and its texture maps. Tint only the outside-facing surfaces.
  const colors = {
    PBR_GroundStone: 0x84817b, PBR_WallWood: 0x98715f, PBR_Limestone: 0x777975,
    PBR_RoofTile: 0xd29275, PBR_ChampagneMetal: 0xae8e6c,
    PBR_WarmGlass: 0x789799, PBR_DarkCeiling: 0x777271,
  };
  const tinted = new Map();
  for (const name of ['01_EXTERIOR','02_ROOF','03_ENTRANCE']) {
    model.getObjectByName(name)?.traverse(object => {
      if (!object.isMesh || object.name.startsWith('ENTRANCE_Sign_')) return;
      const tint = original => {
        const hex = colors[original.name];
        if (!hex) return original;
        if (!tinted.has(original)) {
          const copy = original.clone();
          copy.color.setHex(hex);
          tinted.set(original, copy);
        }
        return tinted.get(original);
      };
      object.material = Array.isArray(object.material) ? object.material.map(tint) : tint(object.material);
    });
  }

  const sideRibs = [], timberRibs = [], upperRibs = [], eaves = [], roofEnds = [];
  const slateTones = [0xc4c8c4,0xd7dbd2,0xb9c1bd,0xf2eee0];
  const woodTones = [0xd3b6a6,0xf1d5bc,0xc6a293,0xffe5c8];
  for (const side of [-1, 1]) {
    box('深灰翼楼立面',[side*22.6,5.9,29.38],[14.2,9.32,.3],charcoal);
    box('暖木入口侧墙',[side*10.9,5.25,29.50],[10.1,8.05,.36],walnut);
    box('入口宽木柱',[side*5.90,4.54,30.45],[.55,6.72,.55],timber);
    box('入口柱脚',[side*5.90,1.56,30.45],[.71,.63,.67],slate);
    box('柱间窄灯',[side*5.90,4.95,30.75],[.105,1.5,.055],light);
    for (let i=0;i<44;i++) sideRibs.push(piece([side*(15.72+i*.32),5.9,29.65],[.12,9.3,.22],slateTones[i%4]));
    for (let i=0;i<24;i++) timberRibs.push(piece([side*(6.15+i*.387),5.25,29.84],[.15,8.1,.26],woodTones[i%4]));
    box('翼楼横向压边',[side*22.6,10.62,29.66],[14.2,.4,.48],slate);
    box('石材勒脚',[side*22.6,1.36,29.69],[14.2,.42,.5],slate);
  }
  box('门头宽檐',[0,8.26,31.15],[13.95,.41,1.72],walnut);
  box('檐口铜收边',[0,8.45,32.04],[13.95,.085,.10],bronze);
  box('门头下暖光',[0,8.04,31.8],[12.8,.045,.085],light);
  // The original glyph mesh carries the preserved 大剧院 name.
  const sign = model.getObjectByName('ENTRANCE_Sign_大剧院');
  const plaque = model.getObjectByName('ENTRANCE_Sign_Back');
  if (sign && plaque) {
    sign.scale.multiplyScalar(1.66);
    sign.position.set(0,7.40,30.98);
    plaque.position.set(0,7.41,30.86);
    plaque.scale.x *= 1.4;
  }
  for (const y of [9.64,11.07]) box('立面通长梁',[0,y,29.72],[58.6,.23,.43],charcoal);
  for (let i=0;i<107;i++) sideRibs.push(piece([(i-53)*.54,10.38,29.54],[.14,1.39,.19],slateTones[i%4]));

  box('上层木构墙身',[0,13.06,27.25],[31.5,1.45,.24],walnut);
  for (const y of [12.42,13.72]) box('上层木梁',[0,y,27.42],[32,.16,.22],copper);
  for (let i=0;i<7;i++) {
    const x = (i - 3) * 4.38;
    box('木窗格背板',[x,13.065,27.47],[3.67,1.01,.10],doorPanel);
    for (let j=0;j<14;j++) upperRibs.push(piece([x+(j-6.5)*.25,13.065,27.58],[.082,1.02,.11],woodTones[(i+j)%4]));
    box('上层柱',[x-2.08,13.05,27.59],[.29,1.57,.29],timber);
  }
  for (const [width,y,z] of [[37.7,11.89,30.2],[34.7,12.97,29.18]]) {
    for (let x=-width/2+.19; x<width/2; x+=.39) {
      eaves.push(piece([x,y,z],[.17,.18,.81]));
      roofEnds.push(piece([x,y+.15,z+.41],[.155,.15,.17]));
    }
    box('木檐横枋',[0,y-.17,z-.38],[width,.23,.50],timber);
  }
  series('翼楼金属竖格栅',sideRibs,charcoal);
  series('入口暖木竖格栅',timberRibs,timber);
  series('上层木窗竖棂',upperRibs,copper);
  series('双层屋檐椽口',eaves,timber);
  series('屋檐瓦当',roofEnds,copper);

  layStonePlaza(details);
  for (const side of [-1,1]) {
    box('石质景观花池',[side*25,.25,34.2],[12,.5,3.8],slate);
    box('花池土壤',[side*25,.52,34.2],[11.6,.09,3.37],soil);
    box('木质休息凳',[side*24.5,.68,38],[4.1,.2,.83],timber);
    for (const dx of [-1.5,1.5]) box('坐凳石脚',[side*24.5+dx,.31,38],[.25,.7,.54],charcoal);
    for (const x of [12.5,17.2,32.6]) {
      box('广场矮灯',[side*x,.52,37.05],[.25,1.02,.24],charcoal);
      box('矮灯发光带',[side*x,.9,37.05],[.26,.085,.25],light);
    }
  }
  addEntranceTrees(details);

  const original = model.getObjectByName('03_ENTRANCE5');
  if (original) original.visible = false;
  const entry = createDoor(details,'入口玻璃门',0,ENTRY_Z,1.22,5.10,1.77,
    {panel:glazing,frame:bronze,handle:brass});
  return { updateExteriorDoor(z) { entry(1-T.MathUtils.smoothstep(z,ENTRY_Z+2.85,ENTRY_Z+13.8)); } };
}