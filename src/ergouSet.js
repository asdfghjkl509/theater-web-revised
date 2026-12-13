import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MAIN_HALL_DROP, STAGE_FOCUS } from './hallGeometry';
import { positionAt, finaleTransitionMs } from './ergouScore';

export async function buildSet(scene, camera, seats, read, reduced) {
  const {scene:root} = await new GLTFLoader().loadAsync('/assets/ergou/stage.glb');
  root.position.set(0,2.29-MAIN_HALL_DROP,-18.1);
  scene.add(root);
  const find = name => root.getObjectByName(name);
  rigLights(find('Rig'));
  function rigLights(group) {
    group.traverse(mesh => {
      if (mesh.material?.name === 'Red LED') mesh.material = new T.MeshBasicMaterial({color:0xff2916,toneMapped:false});
    });
  }
  const screen = find('LED');
  const bridge = find('Bridge');
  const rig = find('Rig');
  const cloth = find('Torn');
  const disk = find('Turntable');
  const basic = options => new T.MeshBasicMaterial({toneMapped:false,...options});
  function add(name,geometry,material,x,y,z,parent) {
    const mesh = new T.Mesh(geometry,material);
    mesh.name = name;
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  screen.material = basic({map:screen.material.map});
  cloth.material.side = T.DoubleSide;
  const haze = add('Cyclorama',new T.PlaneGeometry(21,8),new T.ShaderMaterial({
    uniforms:{warm:{value:0},level:{value:1}},
    vertexShader:'varying vec2 coord; void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 coord; uniform float warm,level;
      void main(){float glow=exp(-length((coord-vec2(.5,.1))*vec2(4.,6.)));
        gl_FragColor=vec4((vec3(.023,.002,.001)+mix(vec3(2.,.018,.006),vec3(2.,.6,.12),warm)*glow)*level,1.);
        #include <colorspace_fragment>
      }`,
  }),0,3.8,-6.5,root);
  const glow = haze.material.uniforms;
  const ambient = new T.HemisphereLight(0xffe6ca,0x95614a,.46);
  root.add(ambient);
  const lights = [0xff3820,0xffcb87,0x93bdff].map((color,i) => {
    const light = new T.PointLight(color,45,19,1.5);
    light.name = ['RedLight','WarmLight','ColdLight'][i];
    light.position.set((i-1)*4,5,2);
    root.add(light);
    return light;
  });
  const markers = new Map();
  const haloMaterial = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`varying vec2 coord;
      void main(){
        coord=uv;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`varying vec2 coord;
      void main(){
        float r=length(coord-.5);
        gl_FragColor=vec4(1.,.57,.15,pow(max(0.,1.-2.*r),3.));
      }`,
  });
  let wasFinale = false;
  const front = new T.Vector3(0,-.52,-8.25);
  const back = new T.Vector3(0,11,14.4);
  const focusPoint = new T.Vector3();
  const hallCenter = new T.Vector3(0,0,3);
  const spotlight = new T.SpotLight(0xffead1,0,22,.58,.68,1.4);
  spotlight.name = 'Spotlight';
  spotlight.position.set(0,7,4);
  root.add(spotlight,spotlight.target);
  function update() {
    const { state, now, set } = read();
    if (!state) return 1;
    const finale = state.phase === 'finale';
    if (wasFinale && !finale) {
      camera.fov = 55;
      camera.updateProjectionMatrix();
      for (const lamp of markers.values()) lamp.visible = false;
    }
    wasFinale = finale;
    const elapsed = finale ? Math.max(0,now-state.ended) : 0;
    const dim = finale && reduced ? 1 : T.MathUtils.smoothstep(elapsed,0,finaleTransitionMs*.8);
    const level = 1 - .965*dim;
    ambient.intensity = .46*level;
    const progress = T.MathUtils.smoothstep(elapsed,0,finaleTransitionMs);
    const intro = state.phase === 'lobby' || state.phase === 'countdown';
    const fade = state.phase === 'countdown' ? T.MathUtils.clamp((state.startAt-now)/3000,0,1) : 1;
    const time = positionAt(state,now);
    if (finale) {
      const pull = reduced ? 1 : progress;
      camera.position.lerpVectors(front,back,pull);
      camera.fov = T.MathUtils.lerp(55,Math.max(84,T.MathUtils.radToDeg(2*Math.atan(1.75/camera.aspect))),pull);
      camera.updateProjectionMatrix();
      camera.lookAt(focusPoint.lerpVectors(STAGE_FOCUS,hallCenter,reduced ? 1 : progress));
    }
    const ensemble = !intro && !finale && set===0;
    const projection = !intro && !finale && set===1;
    screen.visible = bridge.visible = intro || (!finale && set===2);
    screen.material.color.setScalar(fade);
    cloth.visible = rig.visible = ensemble;
    glow.warm.value = finale || projection ? 1 : 0;
    glow.level.value = projection ? 1.4 : fade;
    rig.position.y = 5.95;
    disk.rotation.y = reduced ? 0 : time*.06;
    spotlight.intensity = intro ? 40*fade : finale ? 105 : 49;
    spotlight.target.position.x = finale ? 0 : 2*Math.sin(time*.6);
    lights[0].position.set(0,2,-3);
    lights[0].intensity = finale ? 18 : projection ? 5 : 51*fade;
    lights[1].position.set(-2,4,3);
    lights[1].intensity = finale ? 60 : projection ? 65 : 26*fade + (now-state.wave < 350 ? 110 : 0);
    lights[2].intensity = projection ? 28 : 16;
    glow.level.value *= level;
    spotlight.intensity *= level;
    for (const light of lights) light.intensity *= level;
    if (finale) for (const m of state.members) {
      if (!markers.has(m.id)) {
        const lamp = add('Seat_'+m.seat,new T.SphereGeometry(.21,12,10),basic({color:0xffef9a}),0,0,0,scene);
        lamp.position.copy(seats.get(m.seat).position).y += 1.5;
        add('Glow_'+m.seat,new T.PlaneGeometry(2.8,2.8),haloMaterial,0,0,0,lamp);
        markers.set(m.id,lamp);
      }
      const lamp = markers.get(m.id);
      lamp.visible = Boolean(m.lit) && elapsed >= finaleTransitionMs;
      lamp.scale.setScalar(now-m.clap < 1200 ? 1.9 : 1.3);
    }
    return finale ? level : intro ? .85*fade : .32;
  }
  return { update };
}
