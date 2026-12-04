import * as T from 'three';

export const MAIN_HALL_DROP = 4.67;
export const STAGE_FOCUS = new T.Vector3(0, 4.65 - MAIN_HALL_DROP, -18.1);
export const FRONT_CENTER_SEAT = 'SEAT_Row_01_Center';

export function seatPosition(matrix, level) {
  return new T.Vector3(matrix[0][3], matrix[2][3] - (level === 0 ? MAIN_HALL_DROP : 0), -matrix[1][3]);
}

export function seatPose(matrix, level = 0) {
  const forward = new T.Vector3(matrix[0][1], 0, -matrix[1][1]).normalize();
  const eye = seatPosition(matrix, level);
  eye.y += 1.55;
  return { eye: eye.addScaledVector(forward, .25), forward };
}

export function closeStageTop(model, { empty = false } = {}) {
  model.traverse(object => {
    if (/^STAGE_(?:Curtain_|Valance|WingCurtain_|MainCurtainTrack|SpotFixture_)/.test(object.name)
      || ['09_DECORATION1', 'WEB_Batch_08_STAGE_PBR_ChampagneMetal'].includes(object.name)) object.visible = false;
  });
  const group = new T.Group();
  group.name = 'Enclosed stage masking';
  const black = new T.MeshBasicMaterial({ color: empty ? 0x262321 : 0x0b0a09, toneMapped: false });
  const front = new T.MeshStandardMaterial({ color: 0x231e19, roughness: .96 });
  const panel = (name, size, position, material = black) => {
    const mesh = new T.Mesh(new T.BoxGeometry(...size), material);
    mesh.name = name;
    mesh.position.set(...position);
    group.add(mesh);
  };
  panel('Continuous stage ceiling', [22.4, .24, 14.8], [0, 10.03, -19.3]);
  panel('Full-width overhead masking', [22.4, 2.65, .30], [0, 11.06, -12.08], front);
  panel('Left wall', [.25, 8, 14.8], [-10.92, 6.25, -19.3]);
  panel('Right wall', [.25, 8, 14.8], [10.92, 6.25, -19.3]);
  panel('Rear blackout', [22.1, 8, .25], [0, 6.25, -25.9]);
  model.getObjectByName('08_STAGE').add(group);
}
// Cut the pit out of every continuous slab so no surface crosses the recessed seating or stage.
export function floorAroundHall({ left, right, back, front, top, thickness, material, name }) {
  const group = new T.Group();
  group.name = name;
  const strip = (a,b,c,d) => {
    if (a>=b || c>=d) return;
    const mesh = new T.Mesh(new T.BoxGeometry(b-a,thickness,d-c),material);
    mesh.position.set((a+b)/2,top-thickness/2,(c+d)/2);
    group.add(mesh);
  };
  strip(left,right,back,-29.2);
  strip(left,right,15,front);
  strip(left,-17.65,Math.max(back,-29.2),Math.min(front,15));
  strip(17.65,right,Math.max(back,-29.2),Math.min(front,15));
  return group;
}

export function recessMainHall(model) {
  for (const name of ['06_SEATING','08_STAGE']) model.getObjectByName(name).position.y -= MAIN_HALL_DROP;
  for (const child of model.getObjectByName('09_DECORATION').children) {
    if (child.name.startsWith('STAGE_')) child.position.y -= MAIN_HALL_DROP;
  }
  for (const [name,left,right,back,front,top,thickness] of [
    ['SITE_Ground',-50,50,-47,47,0,.30],
    ['THEATER_Floor',-30,30,-29,29,1.20,.30],
    ['THEATER_Plinth',-31,31,-30,30,1.20,1.20],
  ]) {
    const original = model.getObjectByName(name);
    if (!original) continue;
    original.visible = false;
    model.add(floorAroundHall({left,right,back,front,top,thickness,material:original.material,name:name+' around recessed hall'}));
  }
  const shell = new T.Group();
  shell.name = '下沉观众厅结构围合';
  const wall = new T.MeshStandardMaterial({color:0x292323,roughness:.94});
  const carpet = model.getObjectByName('SEATING_RearCrossAisle').material;
  const finish = (name, size, position, material = wall) => {
    const mesh = new T.Mesh(new T.BoxGeometry(...size),material);
    mesh.name = name;
    mesh.position.set(...position);
    shell.add(mesh);
  };
  const base = 1.18-MAIN_HALL_DROP;
  finish('下沉池座基础地面',[35.3,.26,44.2],[0,base-.13,-7.1],carpet);
  for (const x of [-17.64,17.64]) {
    finish('地下观众厅侧墙',[.22,1.4-base,44.1],[x,(1.4+base)/2,-7.1]);
    finish('台塔上部侧墙',[.22,13.1,18.4],[x,7.82,-20.25]);
  }
  finish('台塔端墙',[35.3,14.5-base,.24],[0,(14.5+base)/2,-29.17]);
  finish('台塔连续顶板',[35.3,.26,16.9],[0,14.24,-20.75]);
  finish('舞台上方封板',[34.8,6.15,.26],[0,11.07,-12.54]);
  model.add(shell);
}
