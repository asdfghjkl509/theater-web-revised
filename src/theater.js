import {describeSeat} from './seats';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export async function createTheater(host, ui) {
 const renderer=new T.WebGLRenderer({antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;
 host.appendChild(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color(0x050505);
 const camera=new T.PerspectiveCamera(55,1,.1,200), controls=new OrbitControls(camera,renderer.domElement);
 controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.48;controls.minDistance=4;controls.maxDistance=38;
 const pmrem=new T.PMREMGenerator(renderer), env=pmrem.fromScene(new RoomEnvironment(),.04);
 scene.environment=env.texture;scene.environmentIntensity=0;
 const ambient=new T.AmbientLight(0xffdec0,0);scene.add(ambient);
 const lights=[[-11,6,1],[11,6,1],[-8,7,12],[8,7,12]].map(p=>{const l=new T.PointLight(0xffcb88,0,45,1.5);l.position.set(...p);scene.add(l);return l});
 const stage=new T.Vector3(0,3,-18), overview=new T.Vector3(0,8,16), audience=new T.Vector3(0,3,-18);
 let disposed=false, frame, model, seats=[],pickables=[], hover, transition, elapsed=0;
 const ray=new T.Raycaster(), pointer=new T.Vector2();
 const ring=new T.Mesh(new T.TorusGeometry(.55,.025,8,40),new T.MeshBasicMaterial({color:0xe8c078}));ring.rotation.x=Math.PI/2;ring.visible=false;scene.add(ring);
 const resize=()=>{renderer.setSize(host.clientWidth,host.clientHeight);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix()};resize();window.addEventListener('resize',resize);
 function dispose(){disposed=true;cancelAnimationFrame(frame);window.removeEventListener('resize',resize);controls.dispose();scene.traverse(o=>{o.geometry?.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()}});env.dispose();pmrem.dispose();renderer.dispose();renderer.domElement.remove()}
 try {
 const [g,manifest,mapping]=await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/Theater_Web.glb',e=>{if(e.total)ui.progress=Math.round(e.loaded/e.total*100)}),fetch('/assets/seat_manifest.json').then(r=>r.json()),fetch('/assets/gpu_instance_map.json').then(r=>r.json())]);
 if(disposed)return;
 model=g.scene;scene.add(model);
 for(const n of ['01_EXTERIOR','02_ROOF','03_ENTRANCE','04_FOYER']){const o=model.getObjectByName(n);if(o)o.visible=false}
 model.traverse(o=>{if(o.isLight)o.visible=false});
 const map=new Map(mapping.seats.map(s=>[T.PropertyBinding.sanitizeNodeName(s.node)+':'+s.instance_id,s.seat_id]));
 seats=manifest.seats.map((s,i)=>{const m=s.blender_matrix;return {...s,label:describeSeat(s).label,position:new T.Vector3(m[0][3],m[2][3],-m[1][3])}});
 const byId=new Map(seats.map(s=>[s.id,s]));
 model.traverse(o=>{if(o.isInstancedMesh){let parent=o;while(parent){if(mapping.seats.some(s=>T.PropertyBinding.sanitizeNodeName(s.node)===parent.name)){o.userData.mapNode=parent.name;pickables.push(o);break}parent=parent.parent}}});
 
 function pick(e){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(pickables,false)[0];return hit?byId.get(map.get(hit.object.userData.mapNode+':'+hit.instanceId)):null}
 renderer.domElement.addEventListener('pointermove',e=>{if(ui.state!=='SEAT_SELECTION')return;hover=pick(e);ui.hover=hover?.label||'';renderer.domElement.style.cursor=hover?'pointer':'grab';ring.visible=!!hover;if(hover)ring.position.copy(hover.position).add(new T.Vector3(0,.7,0))});
 let down;
 renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
 renderer.domElement.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5&&ui.state==='SEAT_SELECTION'){const s=pick(e);if(s)select(s.id)}});
 function setState(s){ui.state=s;elapsed=0;controls.enabled=s==='SEAT_SELECTION'}
 function overviewNow(){camera.position.copy(overview);controls.target.copy(audience);controls.update()}
 function select(id){
  if(ui.state!=='SEAT_SELECTION')return;
  const s=byId.get(id);if(!s)return;
  ui.selected=s.label;ui.context.seatId=id;ui.context.viewMode='stage';ring.visible=false;ui.hover='';
  const end=s.position.clone().add(new T.Vector3(0,1.55,0));
  // The seat's local forward axis follows its actual orientation, including side balconies.
  const m=s.blender_matrix, forward=new T.Vector3(m[0][1],0,-m[1][1]).normalize();
  end.addScaledVector(forward,.25);
  const start=end.clone().addScaledVector(forward,.65).add(new T.Vector3(0,.28,0));
  const middle=end.clone().addScaledVector(forward,.32).add(new T.Vector3(0,.18,0));
  camera.position.copy(start);camera.lookAt(stage);controls.target.copy(stage);
  transition={curve:new T.CatmullRomCurve3([start,middle,end]),look:stage.clone(),duration:ui.reduced?.15:2.6};
  setState('CAMERA_TRANSITION');
 } function skip(){if(['LOADING','CAMERA_TRANSITION'].includes(ui.state))return;overviewNow();setState('SEAT_SELECTION')}
 function reset(){ui.context.viewMode='selection';ui.selected='';overviewNow();setState('SEAT_SELECTION')}
 function replay(){overviewNow();setState('BLACK_SCREEN')}
 overviewNow();setState('SEAT_SELECTION');
 let last=performance.now()/1000; // THREE.Clock 自 0.186 起弃用，自己算 delta
 function animate(){if(disposed)return;frame=requestAnimationFrame(animate);const now=performance.now()/1000;const dt=Math.min(now-last,.1);last=now;elapsed+=dt;
 if(ui.state==='BLACK_SCREEN'&&elapsed>(ui.reduced?.05:.8))setState('LIGHT_REVEAL');
 if(ui.state==='LIGHT_REVEAL'&&elapsed>(ui.reduced?.1:5))setState('SEAT_SELECTION');
 let reveal=ui.state==='BLACK_SCREEN'?0:ui.state==='LIGHT_REVEAL'?elapsed/5:1;
 if(ui.reduced&&ui.state==='LIGHT_REVEAL')reveal=1;
 const seated=['STAGE_VIEW','MODULE_READY'].includes(ui.state);
 lights.forEach((l,i)=>l.intensity=35*Math.max(0,Math.min(1,(reveal*1.6-i*.18)))*(seated?.45:1));ambient.intensity=reveal*.35;scene.environmentIntensity=reveal*.4;
 if(ui.state==='CAMERA_TRANSITION'){const t=Math.min(1,elapsed/transition.duration),ease=t*t*(3-2*t);camera.position.copy(transition.curve.getPoint(ease));controls.target.copy(transition.look).lerp(stage,ease);camera.lookAt(controls.target);if(t===1)setState('STAGE_VIEW')}
 if(ui.state==='STAGE_VIEW'&&elapsed>.5)setState('MODULE_READY');
 if(!['MAP','MAP_LOADING','SEAT_SELECTION'].includes(ui.state))renderer.render(scene,camera);
 }animate();
 return {select,skip,reset,replay,dispose,quality:()=>renderer.setPixelRatio(ui.lowQuality?1:Math.min(devicePixelRatio,1.5))};
 }catch(error){dispose();throw error}
}
function seatLabel(id,i){const main=id.match(/Row_(\d+)_Seat_(-?\d+)_(\d+)/);if(main)return `主层${main[2]==='-1'?'左':'右'}区 · ${Number(main[1])} 排 · ${Number(main[3])+1} 座`;return `${id.includes('Box')?'包厢':'楼座'} · ${id.replace(/^SEAT_/, '').replaceAll('_',' ')}`}




