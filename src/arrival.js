import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FRONT_CENTER_SEAT, MAIN_HALL_DROP, closeStageTop, floorAroundHall, recessMainHall, seatPose } from './hallGeometry';
import { dressArrival } from './arrivalFacade';
import { dressFoyer } from './foyerDecor';
import { MAIN_AISLE_X, MAIN_ENTRY_Z, buildAuditoriumEntrances } from './auditoriumEntrances';

const vector = values => new T.Vector3(...values);

export function createArrival(host, { onArrival, onError, reduced }) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 2;
  skyCanvas.height = 256;
  const context = skyCanvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#365b81');
  gradient.addColorStop(.48, '#7699ac');
  gradient.addColorStop(1, '#c8b6a2');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 2, 256);
  const backdrop = new T.CanvasTexture(skyCanvas);
  backdrop.colorSpace = T.SRGBColorSpace;
  scene.background = backdrop;
  scene.fog = new T.Fog(0x899da5, 65, 176);
  const camera = new T.PerspectiveCamera(51, 1, .08, 230);
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .06);
  room.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .58;

  const sky = new T.HemisphereLight(0xe7efff, 0x756156, 1.14);
  const sun = new T.DirectionalLight(0xffdfbe, 1.72);
  sun.position.set(-24, 35, 34);
  scene.add(sky, sun);
  const plazaMaterial = new T.MeshStandardMaterial({color:0x4b4c4c,roughness:1});
  const plaza = floorAroundHall({left:-160,right:160,back:-122,front:178,top:-.2,thickness:.18,
    material:plazaMaterial,name:'剧院广场地基'});
  scene.add(plaza);
  for (const [x, y, z, intensity] of [[0, 8, 26, 240], [0, 6, 19, 110], [0, 4.85, 17.2, 47], [5.4, 4.7, 17.0, 41], [-5.4, 4.7, 17.0, 41], [-6, 2.5, 8, 115], [6, 2.5, -5, 135]]) {
    const light = new T.PointLight(0xffd6a5, intensity, 29, 2);
    light.position.set(x, y, z);
    scene.add(light);
  }

  const resize = () => {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    updateFieldOfView();
    camera.updateProjectionMatrix();
    if (model) renderer.render(scene, camera);
  };
  const observer = new ResizeObserver(resize);
  let disposed = false, stopped = false, frame, model, path, targets, facade, entrances, eye, arrivalFraming = 0;
  const times = [0, 2.3, 4.25, 6.1, 7.55, 9.0, 10.3, 11.85, 13.6, 14.6, 16.05, 17.6, 18.85, 20.0];
  const landedAt = 21.4;

  function updateFieldOfView() {
    const horizontal = T.MathUtils.degToRad(T.MathUtils.lerp(54, 69, arrivalFraming));
    const portrait = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(horizontal / 2) / camera.aspect));
    camera.fov = Math.min(104, Math.max(T.MathUtils.lerp(51, 75, arrivalFraming), portrait));
  }

  function show(time) {
    const end = times.at(-1);
    const index = Math.max(0, times.findLastIndex(t => time >= t));
    let progress = 1;
    if (index < times.length - 1) {
      const duration = times[index + 1] - times[index];
      const t = (time - times[index]) / duration;
      const startRate = index ? 2 * duration / (times[index + 1] - times[index - 1]) : 0;
      const endRate = index < times.length - 2 ? 2 * duration / (times[index + 2] - times[index]) : 0;
      const blend = t * t * (3 - 2 * t) + t * (1 - t) ** 2 * startRate - t * t * (1 - t) * endRate;
      progress = (index + blend) / (times.length - 1);
    }
    arrivalFraming = T.MathUtils.smoothstep(time, 12.55, landedAt);
    updateFieldOfView();
    camera.updateProjectionMatrix();
    camera.position.copy(path.getPoint(progress));
    const landing = T.MathUtils.smoothstep(time, end, landedAt);
    camera.position.lerp(eye, landing);
    const aim = targets.getPoint(progress);
    aim.y = T.MathUtils.lerp(aim.y, 7.25 - MAIN_HALL_DROP, landing);
    camera.lookAt(aim);
    facade.updateExteriorDoor(camera.position.z);
    entrances.updateMainDoor(camera.position.z);
    const exterior = 1 - T.MathUtils.smoothstep(time, 5, 9);
    sun.intensity = exterior * 1.72;
    sky.intensity = .48 + exterior * .65;
    scene.environmentIntensity = .32 + exterior * .19;
    renderer.render(scene, camera);
    return time >= landedAt;
  }

  function skip() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    if (path) show(landedAt);
    onArrival();
  }

  function disposeModel(root) {
    const geometries = new Set(), materials = new Set(), textures = new Set();
    root.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!material) continue;
        materials.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      }
    });
    textures.forEach(texture => texture.dispose());
    materials.forEach(material => material.dispose());
    geometries.forEach(geometry => geometry.dispose());
  }

  observer.observe(host);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  Promise.all([
    loader.loadAsync('/assets/Theater_Web.glb'),
    fetch('/assets/seat_manifest.json').then(response => {
      if (!response.ok) throw new Error('剧场座位数据加载失败');
      return response.json();
    }),
  ]).then(([gltf, manifest]) => {
    if (disposed) { disposeModel(gltf.scene); return; }
    model = gltf.scene;
    model.traverse(object => { if (object.isLight) object.visible = false; });
    closeStageTop(model, { empty: true });
    facade = dressArrival(model);
    entrances = buildAuditoriumEntrances(model);
    recessMainHall(model);
    dressFoyer(model);
    scene.add(model);
    const seat = manifest.seats.find(item => item.id === FRONT_CENTER_SEAT);
    if (!seat) throw new Error('找不到主层 1 排 1 座');
    ({ eye } = seatPose(seat.blender_matrix));
    path = new T.CatmullRomCurve3([
      [13, 13, 86], [5, 8.8, 64], [.25, 4.2, 43], [0, 3.10, 32.5],
      [.35, 2.86, 28.35], [3.25, 2.76, 23.2], [MAIN_AISLE_X, 2.79, 18.2],
      [MAIN_AISLE_X, 2.79, MAIN_ENTRY_Z+.62], [MAIN_AISLE_X, 2.79, 13.6], [MAIN_AISLE_X, 2.70, 11.7],
      [MAIN_AISLE_X, 5.8-MAIN_HALL_DROP, 3.0], [MAIN_AISLE_X, 4.75-MAIN_HALL_DROP, -5.9],
      [1.85, 4.55-MAIN_HALL_DROP, -7.0], [eye.x, 4.45-MAIN_HALL_DROP, eye.z],
    ].map(vector));
    targets = new T.CatmullRomCurve3([
      [0, 10.4, 25], [0, 8.0, 26], [0, 5.1, 26], [0, 4.25, 22.8],
      [1.3, 3.24, 15.42], [3.85, 3.1, 15.32], [MAIN_AISLE_X, 2.76, MAIN_ENTRY_Z-.75],
      [MAIN_AISLE_X, 2.45, 10.6], [MAIN_AISLE_X, 1.78, -2], [3.9, 5.15-MAIN_HALL_DROP, -15],
      [1.8, 4.1-MAIN_HALL_DROP, -13.4], [0, 4.15-MAIN_HALL_DROP, -16.7],
      [0, 5.1-MAIN_HALL_DROP, -17.8], [0, 5.6-MAIN_HALL_DROP, -18.1],
    ].map(vector));
    resize();
    if (stopped) { show(landedAt); return; }
    if (reduced) { skip(); return; }
    const started = performance.now();
    const animate = now => {
      const elapsed = Math.min(landedAt, (now - started) / 1000);
      if (show(elapsed)) { stopped = true; onArrival(); }
      else frame = requestAnimationFrame(animate);
    };
    show(0);
    frame = requestAnimationFrame(animate);
  }).catch(error => { if (!disposed) onError(error); });

  return {
    skip,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      if (model) disposeModel(model);
      disposeModel(plaza);

      backdrop.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}