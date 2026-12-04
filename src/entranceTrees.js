import * as T from 'three';

const UP = new T.Vector3(0, 1, 0);
const AXIS = new T.Vector3(1, 0, 0);
const BARK = [0x3e3027, 0x514036, 0x675246, 0x766256].map(hex => new T.Color(hex));
const LEAVES = [0x576246, 0x6e7248, 0x8b7d51, 0xa18d56, 0xb29260].map(hex => new T.Color(hex));
const HEDGE = [0x33452f, 0x465838, 0x61704a, 0x7b8053, 0x394a34].map(hex => new T.Color(hex));

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function addEntranceTrees(parent) {
  const wood = {positions: [], colors: []};
  const foliage = {positions: [], colors: []};
  const treeGroup = new T.Group();
  treeGroup.name = '广场落叶乔木与灌木';
  parent.add(treeGroup);

  function emit(batch, vertices, colors) {
    vertices.forEach((point, i) => {
      batch.positions.push(point.x, point.y, point.z);
      const tone = colors[i];
      batch.colors.push(tone.r,tone.g,tone.b);
    });
  }

  function tube(path, root, tip, sides, random) {
    const rings = [];
    const cuts = Array.from({length:sides}, () => .88 + random() * .26);
    for (let i = 0; i < path.length; i += 1) {
      const direction = path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize();
      const across = new T.Vector3().crossVectors(Math.abs(direction.y) > .91 ? AXIS : UP,direction).normalize();
      const depth = new T.Vector3().crossVectors(direction,across).normalize();
      const width = T.MathUtils.lerp(root,tip,i/(path.length-1));
      rings.push(Array.from({length:sides}, (_,j) => {
        const angle = j*Math.PI*2/sides + .095*Math.sin(i*.93+j*.45);
        const radius = width * cuts[j] * (.95+random()*.10);
        return path[i].clone().addScaledVector(across,Math.cos(angle)*radius)
          .addScaledVector(depth,Math.sin(angle)*radius);
      }));
    }
    for (let i = 1; i < rings.length; i += 1) {
      for (let j = 0; j < sides; j += 1) {
        const k = (j+1)%sides;
        const a = BARK[Math.floor(random()*BARK.length)];
        const b = BARK[(j+i)%BARK.length];
        emit(wood,[rings[i-1][j],rings[i-1][k],rings[i][j]],[a,b,a]);
        emit(wood,[rings[i-1][k],rings[i][k],rings[i][j]],[b,b,a]);
      }
    }
  }

  function leaf(center, length, width, tones, random) {
    const angle = random()*Math.PI*2;
    const stem = new T.Vector3(Math.cos(angle), (random()-.48)*1.18, Math.sin(angle)).normalize();
    const cross = new T.Vector3().crossVectors(stem,UP).normalize().addScaledVector(UP,(random()-.5)*1.35).normalize();
    const head = center.clone().addScaledVector(stem,length*.52);
    const tail = center.clone().addScaledVector(stem,-length*.47);
    const left = center.clone().addScaledVector(cross,width*.51);
    const right = center.clone().addScaledVector(cross,-width*.51);
    const vein = center.clone().addScaledVector(UP,width*.12);
    const color = tones[Math.floor(random()*tones.length)];
    const dark = color.clone().multiplyScalar(.78);
    const ridge = color.clone().multiplyScalar(1.16);
    emit(foliage,[tail,left,vein,left,head,vein,head,right,vein,right,tail,vein],
      [dark,color,ridge,color,dark,ridge,dark,dark,ridge,dark,dark,ridge]);
  }

  for (const [x,z,height,spread,seed] of [[-28.95,34.8,7.45,1.16,5841],[-21.9,33.9,6.25,.93,4132],
    [21.6,34.05,6.65,1.02,9068],[28.45,34.85,7.08,1.13,2178]]) {
    const random = randomSource(seed);
    const root = new T.Vector3(x,.55,z);
    const lean = (random()-.5)*1.0;
    const bend = (random()-.5)*.86;
    const trunk = [root,root.clone().add(new T.Vector3(lean*.11,.28,bend*.1)),
      root.clone().add(new T.Vector3(-lean*.27,height*.28,bend*.23)),
      root.clone().add(new T.Vector3(lean*.45,height*.51,-bend*.31)),
      root.clone().add(new T.Vector3(lean*.76,height*.75,bend*.42)),
      root.clone().add(new T.Vector3(lean,height,bend))];
    tube(trunk,.25*spread,.009,10,random);
    for (let i = 0; i < 5; i += 1) {
      const angle = (i+random()*.48)*1.255;
      const flare = new T.Vector3(Math.cos(angle),0,Math.sin(angle));
      tube([root.clone().addScaledVector(UP,.29),root.clone().addScaledVector(flare,.22).addScaledVector(UP,.075),
        root.clone().addScaledVector(flare,.59+random()*.32)],.092,.012,6,random);
    }
    for (let b = 0; b < 10; b += 1) {
      const angle = b*2.39996+random()*.52;
      const radial = new T.Vector3(Math.cos(angle),0,Math.sin(angle));
      const cross = new T.Vector3(-radial.z,0,radial.x);
      const t = .13 + b*.084;
      const anchor = trunk[2].clone().lerp(trunk[4],t);
      const radius = (2.0 + random()*1.04 - t*.95)*spread;
      const rise = 1.46 + random()*1.33;
      const elbow = anchor.clone().addScaledVector(radial,radius*.39).addScaledVector(UP,rise*.33);
      const fork = anchor.clone().addScaledVector(radial,radius*.72).addScaledVector(cross,(random()-.5)*.61).addScaledVector(UP,rise*.69);
      const tip = anchor.clone().addScaledVector(radial,radius).addScaledVector(cross,(random()-.5)*.69).addScaledVector(UP,rise);
      tube([anchor,elbow,fork,tip],(.108-t*.055)*spread,.008,7,random);
      const spine = [elbow,elbow.clone().lerp(fork,.6),fork,fork.clone().lerp(tip,.57),tip];
      for (let j = 0; j < spine.length; j += 1) {
        const turn = (j%2 ? -1 : 1)*(.32+random()*.89);
        const start = spine[j];
        const wrist = start.clone().addScaledVector(radial,.28+random()*.22).addScaledVector(cross,turn*.5).addScaledVector(UP,.35+random()*.41);
        const end = wrist.clone().addScaledVector(radial,.20+random()*.39).addScaledVector(cross,turn*.41).addScaledVector(UP,.26+random()*.47);
        tube([start,wrist,end],.030-j*.0038,.0038,5,random);
        for (const side of [-1,1]) {
          const twig = wrist.clone().lerp(end,.2+random()*.48);
          const bud = twig.clone().addScaledVector(cross,side*(.17+random()*.34)).addScaledVector(radial,.13+random()*.25)
            .addScaledVector(UP,.28+random()*.36);
          tube([twig,twig.clone().lerp(bud,.55).addScaledVector(UP,-.03),bud],.0085,.0017,4,random);
          if (random()>.60) for (let l=0;l<8;l+=1) {
            const position=bud.clone().add(new T.Vector3((random()-.5)*.61,(random()-.5)*.44,(random()-.5)*.56));
            leaf(position,.15+random()*.14,.067+random()*.055,LEAVES,random);
          }
        }
      }
    }
  }

  const random = randomSource(10122);
  for (const side of [-1,1]) {
    for (let i=0;i<12;i+=1) {
      const x = side*(19.55+i*.97);
      const z = 34.86 + (random()-.5)*.48;
      const height = .50 + random()*.36;
      for (let j=0;j<232;j+=1) {
        const angle=random()*Math.PI*2;
        const radius=Math.sqrt(random());
        const top = Math.sqrt(Math.max(0,1-radius*radius));
        const point=new T.Vector3(x+Math.cos(angle)*radius*.70,.58+top*height*(.68+random()*.36),z+Math.sin(angle)*radius*.53);
        leaf(point,.13+random()*.13,.062+random()*.05,HEDGE,random);
      }
      for (let j=0;j<7;j+=1) {
        leaf(new T.Vector3(x+(random()-.5)*.84,.567,z+(random()-.5)*1.59),.15,.084,LEAVES,random);
      }
    }
  }
  for (const [name,batch,roughness] of [['多级分叉与细枝',wood,.94],['疏叶树冠与灌木叶片',foliage,.86]]) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(batch.positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3));
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness,side:T.DoubleSide}));
    mesh.name=name;
    treeGroup.add(mesh);
  }
}