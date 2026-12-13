import {describeSeat} from './seats';
import {MAIN_HALL_DROP,STAGE_FOCUS,closeStageTop,recessMainHall,seatPose,seatPosition} from './hallGeometry';
import {buildAuditoriumEntrances} from './auditoriumEntrances';
import {createStageSnow} from './stageSnow3d';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export async function createTheater(host, ui, { stageBuilder, watchRoom = false, manifest, signal, preload = false } = {}) {
 const renderer=new T.WebGLRenderer({antialias:true});
 const gl = renderer.getContext();
 const info = stageBuilder && gl.getExtension('WEBGL_debug_renderer_info');
 const software = info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
 renderer.setPixelRatio(software ? .75 : Math.min(devicePixelRatio,1.5));renderer.toneMapping=T.ACESFilmicToneMapping;
 host.appendChild(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color(0x050505);
 const camera=new T.PerspectiveCamera(55,1,.1,200), controls=new OrbitControls(camera,renderer.domElement);
 controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.48;controls.minDistance=4;controls.maxDistance=38;
 const pmrem=new T.PMREMGenerator(renderer), room=new RoomEnvironment(), env=pmrem.fromScene(room,.04);
 room.dispose();
 scene.environment=env.texture;scene.environmentIntensity=0;
 const ambient=new T.AmbientLight(0xffdec0,0);scene.add(ambient);
 let houseLevel=1;
 const lights=[[-11,6,1],[11,6,1],[-8,7,12],[8,7,12]].map(p=>{const l=new T.PointLight(0xffcb88,0,45,1.5);l.position.set(p[0],p[1]-2.0,p[2]);scene.add(l);return l});
 const stage=STAGE_FOCUS, overview=new T.Vector3(0,8,16), audience=STAGE_FOCUS;
 let disposed=false, frame, model, seats=[],pickables=[], hover, transition, elapsed=0;
 const canvas=renderer.domElement;
 let lookDrag;
 const seatLook=new T.Euler(0,0,0,'YXZ');
 const canLook=()=>ui.state==='STAGE_VIEW'||ui.state==='MODULE_READY';
 const ray=new T.Raycaster(), pointer=new T.Vector2();
 const ring=new T.Mesh(new T.TorusGeometry(.55,.025,8,40),new T.MeshBasicMaterial({color:0xe8c078}));ring.rotation.x=Math.PI/2;ring.visible=false;scene.add(ring);
 const resize=()=>{
  const width=Math.max(1,host.clientWidth), height=Math.max(1,host.clientHeight);
  renderer.setSize(width,height);
  camera.aspect=width/height;
  // Preserve enough horizontal stage coverage in portrait viewports.
  camera.fov=Math.max(55,T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(23))/camera.aspect)));
  camera.updateProjectionMatrix();
 };
 resize();window.addEventListener('resize',resize);
 function dispose(){disposed=true;cancelAnimationFrame(frame);window.removeEventListener('resize',resize);controls.dispose();scene.traverse(o=>{o.geometry?.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()}});env.dispose();pmrem.dispose();renderer.dispose();renderer.domElement.remove()}
 try {
 const manager=new T.LoadingManager();
 const abort=()=>manager.abort();
 const loader=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
 const readJson=async url=>{
  const response=await fetch(url,{signal});
  if(!response.ok)throw new Error(url+' '+response.status);
  return response.json();
 };
 const loadScene=(url,onProgress)=>loader.loadAsync(url,onProgress).then(gltf=>{
  scene.add(gltf.scene);
  return gltf.scene;
 });
 const progress=[0,0];
 const track=(index,weight)=>event=>{
  if(!event.total)return;
  progress[index]=Math.round(event.loaded/event.total*weight);
  ui.progress=progress[0]+progress[1];
 };
 const assets=await (async()=>{
  signal?.throwIfAborted();
  signal?.addEventListener('abort',abort,{once:true});
  try {
   return await Promise.allSettled([
    loadScene('/assets/Theater_Web.glb',track(0,80)),
    stageBuilder ? null : loadScene('/assets/Dazhuangwang_Warm.glb',track(1,15)),
    manifest ?? readJson('/assets/seat_manifest.json'),
    readJson('/assets/gpu_instance_map.json'),
   ]);
  } finally {
   signal?.removeEventListener('abort',abort);
  }
 })();
 signal?.throwIfAborted();
 const [hall,set,seatManifest,mapping]=assets.map(result=>{
  if(result.status==='rejected')throw result.reason;
  return result.value;
 });
 model=hall;closeStageTop(model);const entrances=buildAuditoriumEntrances(model);recessMainHall(model);
 // Align the baked warm-white set to the existing stage deck and proscenium.
 if(set) set.position.set(0,2.295-MAIN_HALL_DROP,-18.1);
 set?.scale.setScalar(1.08);
 const setMaterials=new Set();
 set?.traverse(object=>{
  if(!object.isMesh)return;
  object.material.toneMapped=false;
  setMaterials.add(object.material);
 });
 const updateStageSnow=set && createStageSnow(set,scene);
 for(const n of ['01_EXTERIOR','02_ROOF','03_ENTRANCE','04_FOYER']){const o=model.getObjectByName(n);if(o)o.visible=false}
 model.traverse(o=>{if(o.isLight)o.visible=false});
 const nodes=new Set();
 const map=new Map(mapping.seats.map(s=>{
  const node=T.PropertyBinding.sanitizeNodeName(s.node);
  nodes.add(node);
  return [node+':'+s.instance_id,s.seat_id];
 }));
 seats=seatManifest.seats.map(s=>{const seat=describeSeat(s);return {...seat,position:seatPosition(s.blender_matrix,seat.level)}});
 const byId=new Map(seats.map(s=>[s.id,s]));
 const show = await stageBuilder?.(scene,camera,byId);
 signal?.throwIfAborted();
 model.traverse(o=>{if(o.isInstancedMesh){let parent=o;while(parent){if(nodes.has(parent.name)){o.userData.mapNode=parent.name;pickables.push(o);break}parent=parent.parent}}});
 
 function pick(e){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(pickables,false)[0];return hit?byId.get(map.get(hit.object.userData.mapNode+':'+hit.instanceId)):null}
 renderer.domElement.addEventListener('pointermove',e=>{if(ui.state!=='SEAT_SELECTION')return;hover=pick(e);ui.hover=hover?.label||'';renderer.domElement.style.cursor=hover?'pointer':'grab';ring.visible=!!hover;if(hover)ring.position.copy(hover.position).add(new T.Vector3(0,.7,0))});
 let down;
 renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
 renderer.domElement.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5&&ui.state==='SEAT_SELECTION'){const s=pick(e);if(s)select(s.id)}});
 function setState(s){
  ui.state=s;elapsed=0;controls.enabled=s==='SEAT_SELECTION';
  if(!canLook())finishLookDrag();
  canvas.style.cursor=canLook()?(lookDrag?'grabbing':'grab'):'';
 }
 function lookAtStage(){
  if(!canLook())return;
  finishLookDrag();
  camera.lookAt(stage);
 }
 function finishLookDrag(event){
  if(!lookDrag||(event&&event.pointerId!==lookDrag.id))return;
  const {id}=lookDrag;
  lookDrag=null;
  if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  canvas.style.cursor=canLook()?'grab':'';
 }
 canvas.addEventListener('pointerdown',event=>{
  if(!canLook()||lookDrag||event.button!==0)return;
  seatLook.setFromQuaternion(camera.quaternion);
  lookDrag={id:event.pointerId,x:event.clientX,y:event.clientY};
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor='grabbing';
 });
 canvas.addEventListener('pointermove',event=>{
  if(!canLook()||lookDrag?.id!==event.pointerId)return;
  const pitchLimit=T.MathUtils.degToRad(85);
  seatLook.y-=(event.clientX-lookDrag.x)*.005;
  seatLook.x=T.MathUtils.clamp(seatLook.x-(event.clientY-lookDrag.y)*.004,-pitchLimit,pitchLimit);
  lookDrag.x=event.clientX;
  lookDrag.y=event.clientY;
  camera.quaternion.setFromEuler(seatLook);
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finishLookDrag);
 function overviewNow(){camera.position.copy(overview);controls.target.copy(audience);controls.update()}
 function select(id){
  if(ui.state!=='SEAT_SELECTION')return;
  const s=byId.get(id);if(!s)return;
  ui.selected=s.label;ui.context.seatId=id;ui.context.viewMode='stage';ring.visible=false;ui.hover='';
  const {eye:end,forward}=seatPose(s.blender_matrix,s.level);
  entrances.setSeatDoor(s.level,s.position.x,0);
  const start=end.clone().addScaledVector(forward,.65).add(new T.Vector3(0,.28,0));
  const middle=end.clone().addScaledVector(forward,.32).add(new T.Vector3(0,.18,0));
  camera.position.copy(start);camera.lookAt(stage);controls.target.copy(stage);
  transition={curve:new T.CatmullRomCurve3([start,middle,end]),look:stage.clone(),seat:s,duration:ui.reduced?.15:.9};
  setState('CAMERA_TRANSITION');
 } function skip(){if(['LOADING','CAMERA_TRANSITION'].includes(ui.state))return;overviewNow();setState('SEAT_SELECTION')}
 function reset(){ui.context.viewMode='selection';ui.selected='';overviewNow();setState('SEAT_SELECTION')}
 function replay(){overviewNow();setState('BLACK_SCREEN')}
 function chooseWatchSeat(id) {
  const seat = byId.get(id);
  if (!seat) return;
  const { eye } = seatPose(seat.blender_matrix, seat.level);
  entrances.setSeatDoor(seat.level, seat.position.x, 1);
  camera.position.copy(eye);
  lookAtStage();
 }
 overviewNow();
 if (watchRoom) {
  camera.position.set(0, 3.4, 4);
  camera.lookAt(stage);
  setState('MODULE_READY');
 } else if (!preload) setState('SEAT_SELECTION');
 ui.progress=100;
 let last=performance.now()/1000; // THREE.Clock 自 0.186 起弃用，自己算 delta
 function animate(){if(disposed)return;frame=requestAnimationFrame(animate);const now=performance.now()/1000;const dt=now-last;
 if(stageBuilder && ui.hidden) { last=now; return; }
 if(stageBuilder && dt < (software ? .12 : 1/45))return;
 last=now;elapsed+=dt;
 if(ui.state==='BLACK_SCREEN'&&elapsed>(ui.reduced?.05:.8))setState('LIGHT_REVEAL');
 if(ui.state==='LIGHT_REVEAL'&&elapsed>(ui.reduced?.1:5))setState('SEAT_SELECTION');
 let reveal=ui.state==='BLACK_SCREEN'?0:ui.state==='LIGHT_REVEAL'?elapsed/5:1;
 if(ui.reduced&&ui.state==='LIGHT_REVEAL')reveal=1;
 for(const material of setMaterials)material.color.setScalar(Math.min(1,reveal));
 const seated=['CAMERA_TRANSITION','STAGE_VIEW','MODULE_READY'].includes(ui.state);
 const houseTarget=show ? show.update() : watchRoom?.42:seated?.015:1;
 houseLevel=ui.reduced?houseTarget:T.MathUtils.damp(houseLevel,houseTarget,4,dt);
 lights.forEach((l,i)=>l.intensity=35*Math.max(0,Math.min(1,(reveal*1.6-i*.18)))*houseLevel);ambient.intensity=reveal*.35*houseLevel;scene.environmentIntensity=reveal*.4*houseLevel;
 if(ui.state==='CAMERA_TRANSITION'){const t=Math.min(1,elapsed/transition.duration),ease=t*t*(3-2*t);entrances.setSeatDoor(transition.seat.level,transition.seat.position.x,ease);camera.position.copy(transition.curve.getPoint(ease));controls.target.copy(transition.look).lerp(stage,ease);camera.lookAt(controls.target);if(t===1)setState('STAGE_VIEW')}
 if(ui.state==='STAGE_VIEW'&&elapsed>.5)setState('MODULE_READY');
 updateStageSnow?.(dt,canLook(),ui.reduced);
 if(!['MAP','MAP_LOADING','LOADING','SEAT_SELECTION'].includes(ui.state))renderer.render(scene,camera);
 }animate();
 return {show,select,chooseWatchSeat,seats,skip,reset,replay,lookAtStage,dispose,quality:()=>renderer.setPixelRatio(ui.lowQuality?1:Math.min(devicePixelRatio,1.5))};
 }catch(error){dispose();throw error}
}
function seatLabel(id,i){const main=id.match(/Row_(\d+)_Seat_(-?\d+)_(\d+)/);if(main)return `主层${main[2]==='-1'?'左':'右'}区 · ${Number(main[1])} 排 · ${Number(main[3])+1} 座`;return `${id.includes('Box')?'包厢':'楼座'} · ${id.replace(/^SEAT_/, '').replaceAll('_',' ')}`}
