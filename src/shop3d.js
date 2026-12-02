/* 小剧场三维厅：实景加载、选座、入席与环视。 */
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);

/**
 * @param {HTMLElement} host  画布容器
 * @param {object} ui         响应式 UI 状态（由 Vue 传入，直接写字段）
 */
export async function createShopHall(host, ui, { playIntro = false } = {}) {
  // ── 渲染器 ────────────────────────────────────
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const gl = renderer.getContext();
  const rendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const software = rendererInfo && /swiftshader|llvmpipe|software|basic render driver/i.test(
    gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL) || '',
  );
  const maxRatio = Math.max(0.75, Math.min(devicePixelRatio, software ? 0.75 : 1.25));
  let renderRatio = maxRatio;
  let lowQuality = false;
  let frameAverage = 1000 / 60;
  let slowFrames = 0;
  renderer.setPixelRatio(renderRatio);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = !software;
  // 场景几何和灯位固定，镜头移动与调光不需要重算阴影贴图。
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new T.Scene();
  scene.background = new T.Color(0x05060a);
  const camera = new T.PerspectiveCamera(50, 1, 0.08, 120);

  let disposed = false;
  let frame = 0;
  // 自己算 delta，不用 THREE.Clock（0.186 起已弃用）
  let last = performance.now() / 1000;
  let elapsed = 0;

  // ── 加载 ──────────────────────────────────────
  // 不设 decoderPath：three 0.186 的 DRACOLoader 用 import.meta.url 解析解码器，
  // Vite 会把它们一起打包并加好指纹，比往 public 里手抄一份可靠。
  const draco = new DRACOLoader();
  const gltfLoader = new GLTFLoader().setDRACOLoader(draco);

  const track = (e) => {
    if (e.total) ui.progress = Math.min(99, Math.round((e.loaded / e.total) * 100));
  };

  let gltf, data, hdr, oak, poster;
  try {
    [gltf, data, hdr, oak, poster] = await Promise.all([
      gltfLoader.loadAsync('/assets/shop/art-shop.glb', track),
      fetch('/assets/shop/seats.json').then((r) => {
        if (!r.ok) throw new Error('seats.json ' + r.status);
        return r.json();
      }),
      new HDRLoader().loadAsync('/assets/shop/env.hdr').catch(() => null),
      new T.TextureLoader().loadAsync('/assets/shop/stage-oak.webp'),
      new T.TextureLoader().loadAsync('/assets/shop/wall-projection.webp'),

    ]);
  } catch (err) {
    draco.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    throw err;
  }
  if (disposed) return null;

  // ── 环境光照 ──────────────────────────────────
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let envRT = null;
  if (hdr) {
    hdr.mapping = T.EquirectangularReflectionMapping;
    envRT = pmrem.fromEquirectangular(hdr);
    scene.environment = envRT.texture;
    hdr.dispose();
  }
  scene.environmentIntensity = 1.0;

  const model = gltf.scene;
  scene.add(model);

  oak.colorSpace = T.SRGBColorSpace;
  oak.wrapS = oak.wrapT = T.RepeatWrapping;
  oak.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // High-frequency patterns on upholstery break up at auditorium distances.
  const cloth = new Map([
    ['A区灰米织物', 0xbdb09c],
    ['看台蓝灰织物', 0x7f8e9c],
    ['B/C 靠背暖灰色粗织布', 0xaaa296],
    ['座垫深蓝包边', 0x596675],
  ].map(([name, color]) => [name, new T.MeshStandardMaterial({
    name, color, roughness: 0.97, envMapIntensity: 0.45,
  })]));
  const wood = new Set(['台面旧木板', '剧场磨旧木地板', '抽屉红棕染木']);
  const position = new T.Vector3();
  model.updateMatrixWorld(true);

  poster.colorSpace = T.SRGBColorSpace;
  poster.anisotropy = oak.anisotropy;
  const projectionReceivers = new Set();
  function projectPoster(material) {
    if (projectionReceivers.has(material)) return;
    projectionReceivers.add(material);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.wallPoster = { value: poster };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 posterPosition;')
        .replace('#include <project_vertex>', 'posterPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D wallPoster;\nvarying vec3 posterPosition;')
        .replace('#include <opaque_fragment>', `// Paper faces have different depth, UVs and tones. All receive the same
          // image in world coordinates. The projected light dominates where
          // bright, while a limited amount of paper contrast remains visible.
          if (posterPosition.z > 4.10 && posterPosition.z < 4.21) {
            vec2 posterUV = vec2((7.55 - posterPosition.x) / 15.10, (posterPosition.y - 0.31) / 3.37);
            if (all(greaterThan(posterUV, vec2(0.0))) && all(lessThan(posterUV, vec2(1.0)))) {
              vec3 image = texture2D(wallPoster, posterUV).rgb;
              float ink = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
              float brightness = max(max(image.r, image.g), image.b);
              float coverage = smoothstep(0.025, 0.55, brightness);
              float paperResponse = mix(0.84, 1.04, clamp(ink, 0.0, 1.0));
              outgoingLight = outgoingLight * (1.0 - 0.5 * coverage) + image * paperResponse;
            }
          }
          #include <opaque_fragment>
        `);
    };
  }

  // Give the merged geometry meter-based UVs so the board and weave scale is consistent.
  function projectSurface(mesh, repeat) {
    const { position: vertices, normal } = mesh.geometry.attributes;
    const uv = new Float32Array(vertices.count * 2);
    for (let i = 0; i < vertices.count; i++) {
      position.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      const horizontal = !normal || Math.abs(normal.getY(i)) > 0.55;
      uv[i * 2] = (horizontal || !normal || Math.abs(normal.getZ(i)) > 0.55 ? position.x : position.z) * repeat[0];
      uv[i * 2 + 1] = (horizontal ? position.z : position.y) * repeat[1];
    }
    mesh.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
  }

  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      m.envMapIntensity = 1.0;
      if (m.name.startsWith('纸色 ') || m.name === '无人物速写纸') projectPoster(m);
      if (cloth.has(m.name)) {
        o.receiveShadow = false; // avoid self-shadow patterns on the thin upholstered panels
        const matte = cloth.get(m.name);
        if (Array.isArray(o.material)) o.material[o.material.indexOf(m)] = matte;
        else o.material = matte;
      } else if (wood.has(m.name)) {
        o.receiveShadow = false; // the beveled planks otherwise shadow their own top faces
        projectSurface(o, [0.35, 0.55]);
        m.map = oak;
        m.color.setHex(m.name.includes('抽屉') ? 0xbfaa9c : 0xffffff);
        m.roughness = 0.68;
        m.metalness = 0;
        m.roughnessMap = m.metalnessMap = m.normalMap = m.aoMap = null;
      }
      if (/发光|灯罩|暖白/.test(m.name) && m.emissive) {
        m.emissive = new T.Color(0xffb877);
        m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, 1.4);
      }
    }
  });

  // ── 灯组 ──────────────────────────────────────
  // 环境探针只负责环境色和反射，强度压低；画面的形状交给从 Blender 导出的
  // 真实灯组，否则 IBL 的平均光会把整个房间拍平。
  const ENV_BASE = 0.34;
  scene.environmentIntensity = ENV_BASE;

  const W2CD = 0.046; // 瓦 → 坎德拉的经验系数，照着参考渲染调的
  const rig = [];
  let shadowBudget = software ? 0 : 1; // 投影开销大，只给最亮的几盏

  const byEnergy = [...(data.lights || [])].sort((a, b) => b.energy - a.energy);
  for (const L of byEnergy) {
    // Retain the strong wash and practical lamps. The HDR probe supplies the
    // broad fill from the secondary crosslights and audience area lights.
    if (L.kind === 'SPOT' && (L.energy < 200 || (software && Math.abs(L.position[0]) > 4.5))) continue;
    if (L.name.startsWith('观众区基础照明') && Math.abs(L.position[0]) > 1) continue;
    const color = new T.Color().setRGB(...L.color, T.SRGBColorSpace);
    const wallWash = L.kind === 'SPOT' && L.position[2] > 3;
    const intensity = L.energy * W2CD * (wallWash ? 0.68 : 1);
    let light;

    if (L.kind === 'SPOT') {
      light = new T.SpotLight(color, intensity, 0, L.angle ?? 0.6, L.penumbra ?? 0.4, 2);
      light.target.position.set(...L.target);
      scene.add(light.target);
      if (shadowBudget > 0 && L.energy >= 200) {
        light.castShadow = true;
        light.shadow.mapSize.set(768, 768);
        light.shadow.camera.near = 0.5;
        light.shadow.camera.far = 18;
        light.shadow.bias = -0.0015;
        light.shadow.normalBias = 0.02;
        shadowBudget--;
      }
    } else if (L.kind === 'SUN') {
      light = new T.DirectionalLight(color, L.energy);
      light.target.position.set(...L.target);
      scene.add(light.target);
    } else {
      // AREA：这些都是吊灯和柔光补光，用点光源近似足够，开销也低
      light = new T.PointLight(color, intensity, 0, 2);
    }

    light.position.set(...L.position);
    scene.add(light);
    rig.push({ light, base: light.intensity });
  }

  // 一点点底光，保证最暗处不是纯黑的洞
  const ambient = new T.AmbientLight(0x4a5a6e, 0.12);
  scene.add(ambient);
  const AMBIENT_BASE = software ? 0.23 : 0.12;

  /** 统一调暗整组灯（入席时把注意力让给舞台）。 */
  let dim = 1;
  function applyDim(v) {
    dim = v;
    for (const r of rig) r.light.intensity = r.base * v;
    ambient.intensity = AMBIENT_BASE * v;
    scene.environmentIntensity = ENV_BASE * (0.55 + 0.45 * v);
  }

  // ── 座席数据 ──────────────────────────────────
  const seats = data.seats;
  const byId = new Map(seats.map((s) => [s.id, s]));
  const stage = new T.Vector3(...data.stage.center);
  // 视线质心比木台包围盒更接近观众真正在看的高度
  const gaze = new T.Vector3();
  for (const s of seats) gaze.add(new T.Vector3(...s.eye.target));
  gaze.multiplyScalar(1 / seats.length);
  const focus = gaze.clone();

  ui.seats = seats.map((s) => ({ id: s.id, zone: s.zone, row: s.row, number: s.number }));

  // Use the actual authored cushion/back bounds and keep the ray proxies off
  // the render scene. A seat anchor is a chair origin, not a visible surface.
  const unitBox = new T.BoxGeometry();
  const proxyMaterial = new T.MeshBasicMaterial();
  const proxies = [];
  const cushions = new Map();
  const up = new T.Vector3(0, 1, 0);
  for (const seat of seats) {
    const frame = new T.Quaternion().setFromAxisAngle(up, -seat.heading);
    const origin = new T.Vector3(...seat.position);
    for (const [part, bounds] of Object.entries(seat.surfaces || {})) {
      const proxy = new T.Mesh(unitBox, proxyMaterial);
      proxy.position.set(...bounds.center).applyQuaternion(frame).add(origin);
      proxy.quaternion.copy(frame);
      proxy.scale.set(...bounds.size);
      proxy.userData = { seat, part };
      proxy.updateMatrixWorld(true);
      proxies.push(proxy);
      if (part === 'cushion') cushions.set(seat.id, proxy);
    }
  }

  const ringGeo = new T.RingGeometry(0.12, 0.147, 40);
  const ringMat = new T.MeshBasicMaterial({
    color: 0xffd18b, transparent: true, opacity: 0.92, depthWrite: false, side: T.DoubleSide,
  });
  const ring = new T.Mesh(ringGeo, ringMat);
  ring.visible = false;
  scene.add(ring);
  const markGeo = new T.RingGeometry(0.115, 0.151, 40);
  const markMat = new T.MeshBasicMaterial({
    color: 0xffe2af, transparent: true, depthWrite: false, side: T.DoubleSide,
  });
  const chosenMark = new T.Mesh(markGeo, markMat);
  chosenMark.rotation.x = -Math.PI / 2;
  chosenMark.visible = false;
  scene.add(chosenMark);

  function markCushion(id) {
    const cushion = cushions.get(id);
    chosenMark.visible = Boolean(cushion);
    if (!cushion) return;
    chosenMark.position.copy(cushion.position);
    chosenMark.position.y += cushion.scale.y / 2 + 0.012;
  }

  // ── 相机：总览轨道 ─────────────────────────────
  const orbitCamera = camera.clone();
  const controls = new OrbitControls(orbitCamera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.target.copy(focus);
  controls.minDistance = 1.6;
  controls.maxDistance = 7.6;
  controls.minPolarAngle = 24 * DEG;
  controls.maxPolarAngle = Math.PI / 2;
  controls.minAzimuthAngle = -Math.PI + 0.01;
  controls.maxAzimuthAngle = Math.PI - 0.01;
  controls.enablePan = false;
  controls.rotateSpeed = 0.52;
  controls.zoomSpeed = 0.7;

  // The room AABB includes the volume behind the slanted stage backboard.
  // Its closest face reaches z = -2.386 m (including the recessed window frame).
  // Restrict the camera to a convex volume on the audience side. The clearance
  // also keeps the near plane inside when the camera turns or zooms.
  const room = new T.Box3(
    new T.Vector3(-7.51, 0.45, -2.02),
    new T.Vector3(7.51, 3.28, 3.72),
  );
  function keepCameraInside() {
    room.clampPoint(camera.position, camera.position);
  }

  // ── 落座环视（相机固定在眼位，只转头）────────────
  const seated = { yaw: 0, pitch: 0, baseYaw: 0, basePitch: 0, sweepStarted: 0 };
  const YAW_LIMIT = 58 * DEG;
  const PITCH_LIMIT = 26 * DEG;

  function applySeatedLook() {
    const e = new T.Euler(seated.pitch, seated.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(e);
  }

  let drag = null;
  const el = renderer.domElement;

  function onDown(e) {
    if (ui.state === 'SEATED') {
      drag = { x: e.clientX, y: e.clientY, yaw: seated.yaw, pitch: seated.pitch };
      el.setPointerCapture?.(e.pointerId);
      el.style.cursor = 'grabbing';
    }
    down = ui.state === 'CHOOSING' ? [e.clientX, e.clientY] : null;
  }

  function onMove(e) {
    if (drag && ui.state === 'SEATED') {
      seated.yaw = clamp(
        drag.yaw - (e.clientX - drag.x) * 0.0026,
        seated.baseYaw - YAW_LIMIT,
        seated.baseYaw + YAW_LIMIT
      );
      seated.pitch = clamp(
        drag.pitch - (e.clientY - drag.y) * 0.0024,
        seated.basePitch - PITCH_LIMIT,
        seated.basePitch + PITCH_LIMIT
      );
      applySeatedLook();
      return;
    }
    if (ui.state === 'CHOOSING' && !down) pendingHover = [e.clientX, e.clientY];
  }

  function updateHover() {
    if (!pendingHover) return;
    const [x, y] = pendingHover;
    pendingHover = null;
    const hit = pick(x, y);
    ui.hover = hit?.object.userData.seat.id || '';
    el.style.cursor = hit ? 'pointer' : 'grab';
    ring.visible = Boolean(hit);
    if (!hit) return;
    const faceNormal = hit.face.normal;
    normalMatrix.getNormalMatrix(hit.object.matrixWorld);
    const normal = hoverNormal.copy(faceNormal).applyNormalMatrix(normalMatrix);
    // Anchor to the object face center: the cursor can move without the ring drifting.
    ring.position.copy(hit.object.position);
    ring.position.addScaledVector(normal, Math.abs(hit.object.scale.dot(faceNormal)) / 2 + 0.012);
    ring.quaternion.setFromUnitVectors(ringAxis, normal);
    ring.scale.setScalar(hit.object.userData.part === 'back' ? 0.78 : 1);
  }

  function onUp(e) {
    if (drag) {
      drag = null;
      el.releasePointerCapture?.(e.pointerId);
      el.style.cursor = 'grab';
      return;
    }
    if (!down || ui.state !== 'CHOOSING') return;
    const start = down;
    down = null;
    if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return;
    const hit = pick(e.clientX, e.clientY);
    if (hit) choose(hit.object.userData.seat.id);
  }

  let down = null;
  let pendingHover = null;
  const ray = new T.Raycaster();
  const ptr = new T.Vector2();
  const ringAxis = new T.Vector3(0, 0, 1);
  const hoverNormal = new T.Vector3();
  const normalMatrix = new T.Matrix3();

  function pick(x, y) {
    const rect = el.getBoundingClientRect();
    ptr.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    camera.updateMatrixWorld();
    ray.setFromCamera(ptr, camera);
    ray.far = Infinity;
    const [hit] = ray.intersectObjects(proxies, false);
    if (!hit) return null;
    // Reject a chair behind a wall, table or nearer chair geometry.
    ray.far = hit.distance - 0.045;
    return ray.intersectObject(model, true).length ? null : hit;
  }

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointerleave', () => {
    down = null;
    pendingHover = null;
    ring.visible = false;
    ui.hover = '';
  });

  // ── 入座推镜 ──────────────────────────────────
  let travel = null;
  let intro = null;

  // Start and end on the same interior tripod position, away from all walls.
  const frontPos = new T.Vector3(stage.x, 1.86, 3.55);
  const frontAim = new T.Vector3(frontPos.x, frontPos.y, stage.z);

  function frontFov() {
    const deck = data.stage.deck;
    if (!deck) return 58;
    const depth = frontPos.z - deck.max[2];
    const halfWidth = Math.max(frontPos.x - deck.min[0], deck.max[0] - frontPos.x);
    const halfHeight = Math.max(frontPos.y - deck.min[1], deck.max[1] - frontPos.y);
    // Fit the closest corners with margin. Measuring against the wall behind
    // the camera had required a much wider lens than the stage needs.
    const halfAngle = Math.atan(Math.max(halfWidth / camera.aspect, halfHeight) / (depth * 0.9));
    return Math.max(48, 2 * halfAngle / DEG);
  }

  function skipIntro() {
    intro = null;
    camera.fov = frontFov();
    camera.updateProjectionMatrix();
    camera.position.copy(frontPos);
    orbitCamera.position.copy(frontPos);
    controls.target.copy(frontAim);
    controls.enabled = true;
    controls.update();
    keepCameraInside();
    camera.lookAt(controls.target);
    ui.state = 'CHOOSING';
  }

  const wallPosition = new T.Vector3(0, 2.22, -1.98);
  const wallTarget = new T.Vector3(0, 1.99, 4.15);
  const orbitAim = new T.Vector3();

  function wallFov() {
    const distance = wallTarget.z - wallPosition.z;
    const halfWidth = 8.05;
    return Math.max(38, 2 * Math.atan(halfWidth / (distance * camera.aspect)) / DEG);
  }

  function updateFreeOrbit() {
    controls.update();
    camera.position.copy(orbitCamera.position);
    keepCameraInside();
    const azimuth = controls.getAzimuthalAngle();
    const angle = Math.abs(Math.atan2(Math.sin(azimuth), Math.cos(azimuth)));
    const wallBlend = smooth(clamp((angle - 1.95) / 0.82, 0, 1));
    camera.position.lerp(wallPosition, wallBlend);
    orbitAim.copy(controls.target).lerp(wallTarget, wallBlend);
    camera.lookAt(orbitAim);
    const fov = T.MathUtils.lerp(frontFov(), wallFov(), wallBlend);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  function startIntro() {
    intro = { elapsed: 0 };
    controls.enabled = false;
    ui.state = 'INTRO';
    renderIntro(0);
  }

  function renderIntro(dt) {
    intro.elapsed += dt;
    const revealDuration = 1.6;
    const turnDuration = 11.8;
    const turnElapsed = intro.elapsed - revealDuration;

    // Widen the lens at the fixed tripod position before beginning the turn.
    const reveal = T.MathUtils.smootherstep(intro.elapsed, 0, revealDuration);
    const wideFov = frontFov();
    const magnification = T.MathUtils.lerp(1.35, 1, reveal);
    if (turnElapsed >= turnDuration) {
      skipIntro();
      return;
    }

    const time = Math.max(0, turnElapsed / turnDuration);
    // Short acceleration ramps at the start and finish of the turn.
    const ramp = 0.1;
    const distance = time < ramp ? time * time / (2 * ramp)
      : time > 1 - ramp ? 1 - ramp - (1 - time) ** 2 / (2 * ramp)
      : time - ramp / 2;
    const angle = 2 * Math.PI * distance / (1 - ramp);
    // Modulate rotational speed through each quadrant while keeping a full turn.
    const yaw = angle - 0.26 * Math.sin(2 * angle) / 2;
    // Start the retreat with the first turn frame, using the same eased progress.
    // Reverse the same move on the second half of the turn.
    const wallBlend = Math.sin(angle / 2) ** 2;
    camera.position.set(
      T.MathUtils.lerp(frontPos.x, wallPosition.x, wallBlend),
      frontPos.y,
      T.MathUtils.lerp(frontPos.z, wallPosition.z, wallBlend),
    );
    keepCameraInside();
    const frontLens = Math.tan(wideFov * DEG / 2) / magnification;
    const wallLens = Math.tan(wallFov() * DEG / 2);
    const fov = 2 * Math.atan(T.MathUtils.lerp(frontLens, wallLens, wallBlend)) / DEG;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.rotation.set(0, yaw, 0);
  }

  function choose(id, { instant = false } = {}) {
    const s = byId.get(id);
    if (!s) return;
    if (intro) skipIntro();

    // 直接带着 #/shop/seat/:id 进来时不播推镜，立刻落座
    if (instant) {
      travel = null;
      ui.selected = id;
      markCushion(id);
      controls.enabled = false;
      applyDim(0.5);
      sit(s);
      return;
    }

    ui.selected = id;
    ui.hover = '';
    pendingHover = null;
    ring.visible = false;
    markCushion(id);

    const end = new T.Vector3(...s.eye.position);
    const look = new T.Vector3(...s.eye.target);
    const start = camera.position.clone();
    const startLook = camera.getWorldDirection(new T.Vector3()).multiplyScalar(5).add(start);

    // 中途抬一点，走一条有呼吸感的弧线，而不是直线插值
    const mid = start
      .clone()
      .lerp(end, 0.55)
      .add(new T.Vector3(0, 0.85, 0));

    travel = {
      curve: new T.CatmullRomCurve3([start, mid, end]),
      from: startLook,
      to: look,
      t: 0,
      started: performance.now(),
      dur: ui.reduced ? 0.15 : 2.4,
      seat: s,
    };
    controls.enabled = false;
    ui.state = 'TRAVELLING';
  }

  function sit(s) {
    const eye = new T.Vector3(...s.eye.position);
    const look = new T.Vector3(...s.eye.target);
    chosenMark.visible = false;
    camera.position.copy(eye);
    keepCameraInside();
    camera.lookAt(look);
    const e = new T.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    seated.yaw = seated.baseYaw = e.y;
    seated.pitch = seated.basePitch = e.x;
    applySeatedLook();
    applyFov(s);
    if (ui.reduced) finishSeatedSweep();
    else {
      seated.sweepStarted = performance.now();
      ui.state = 'SEATED_SWEEP';
      el.style.cursor = 'default';
    }
  }

  function finishSeatedSweep() {
    seated.yaw = seated.baseYaw;
    seated.pitch = seated.basePitch;
    applySeatedLook();
    ui.state = 'SEATED';
    el.style.cursor = 'grab';
  }

  function updateSeatedSweep(now) {
    const progress = (now - seated.sweepStarted) / 1000;
    if (progress >= 4.6) {
      finishSeatedSweep();
      return;
    }
    const stops = [0, 48, -48, 0];
    const segment = Math.max(0, progress - 0.35) / 1.45;
    const index = Math.min(2, Math.floor(segment));
    seated.yaw = seated.baseYaw + DEG * T.MathUtils.lerp(stops[index], stops[index + 1], smooth(segment - index));
    applySeatedLook();
  }

  /** 保持 Blender 里的取景：宽屏用竖直视场，窄屏改为横向贴合，避免两侧被裁掉。 */
  function applyFov(s) {
    const aspect = host.clientWidth / Math.max(1, host.clientHeight);
    const vFromH = 2 * Math.atan(Math.tan((s.eye.hfov * DEG) / 2) / aspect);
    camera.fov = Math.min(75, Math.max(s.eye.fov, vFromH / DEG));
    camera.updateProjectionMatrix();
  }

  function standUp() {
    travel = null;
    seated.sweepStarted = 0;
    ui.selected = '';
    chosenMark.visible = false;
    skipIntro();
  }

  function lookAtStage() {
    if (ui.state !== 'SEATED') return;
    seated.yaw = seated.baseYaw;
    seated.pitch = seated.basePitch;
    applySeatedLook();
  }

  // ── 尺寸 ──────────────────────────────────────
  function resize() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    orbitCamera.aspect = camera.aspect;
    orbitCamera.updateProjectionMatrix();
    if (ui.selected && ['SEATED', 'SEATED_SWEEP'].includes(ui.state)) applyFov(byId.get(ui.selected));
    else camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // ── 主循环 ────────────────────────────────────
  skipIntro();
  // Compile and render the first static frame before starting the motion clock.
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  if (playIntro && !ui.reduced) startIntro();
  else skipIntro();
  ui.progress = 100;

  function animate() {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    const now = performance.now() / 1000;
    const dt = Math.min(now - last, 0.1);
    last = now;
    elapsed += dt;
    const t = elapsed;

    if (intro) {
      renderIntro(dt);
    } else if (travel) {
      travel.t = Math.min(1, (now * 1000 - travel.started) / (travel.dur * 1000));
      const e = smooth(travel.t);
      camera.position.copy(travel.curve.getPoint(e));
      keepCameraInside();
      camera.lookAt(travel.from.clone().lerp(travel.to, e));
      applyDim(1 - 0.55 * e); // 入座过程中场灯压暗，把注意力交给舞台
      ui.travel = e;
      if (travel.t >= 1) {
        const s = travel.seat;
        travel = null;
        sit(s);
      }
    } else if (ui.state === 'SEATED_SWEEP' || ui.state === 'SEATED') {
      if (ui.state === 'SEATED_SWEEP') updateSeatedSweep(now * 1000);
      // 落座后场灯停在偏暗的观演亮度
      applyDim(dim + (0.5 - dim) * Math.min(1, dt * 1.4));
    } else {
      applyDim(dim + (1 - dim) * Math.min(1, dt * 2));
      updateFreeOrbit();
    }

    if (ui.state === 'CHOOSING') updateHover();
    if (ring.visible) ringMat.opacity = 0.88 + Math.sin(t * 3.4) * 0.08;

    // Keep motion time-based. Drop framebuffer resolution progressively when
    // rendering misses budget, rather than stretching the animation timeline.
    frameAverage += (dt * 1000 - frameAverage) * 0.12;
    slowFrames = frameAverage > 26 ? slowFrames + 1 : 0;
    const floor = lowQuality || software ? 0.5 : 0.65;
    if (slowFrames >= 8 && renderRatio > floor) {
      renderRatio = Math.max(floor, renderRatio * 0.82);
      renderer.setPixelRatio(renderRatio);
      slowFrames = 0;
    }
    renderer.render(scene, camera);
  }
  animate();

  // ── 清理 ──────────────────────────────────────
  function dispose() {
    disposed = true;
    cancelAnimationFrame(frame);
    ro.disconnect();
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    controls.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        for (const v of Object.values(m)) v?.isTexture && v.dispose();
        m.dispose();
      }
    });
    poster.dispose();
    envRT?.dispose();
    pmrem.dispose();
    unitBox.dispose();
    proxyMaterial.dispose();
    draco.dispose();
    renderer.dispose();
    el.remove();
  }

  // 调光用的临时把手：在控制台里改完数值再回填到源码
  if (import.meta.env.DEV) {
    window.__hall = {
      renderer,
      scene,
      camera,
      rig,
      ambient,
      proxies,
      set exposure(v) {
        renderer.toneMappingExposure = v;
      },
      get exposure() {
        return renderer.toneMappingExposure;
      },
      set env(v) {
        scene.environmentIntensity = v;
      },
      scaleRig(k) {
        for (const r of rig) {
          r.base *= k;
          r.light.intensity = r.base * dim;
        }
      },
    };
  }

  return {
    choose,
    skipIntro,
    finishSeatedSweep,
    standUp,
    lookAtStage,
    dispose,
    seats,
    stage,
    focus,
    setQuality(low) {
      lowQuality = low;
      renderRatio = low ? Math.min(renderRatio, 0.8) : maxRatio;
      frameAverage = 1000 / 60;
      slowFrames = 0;
      renderer.setPixelRatio(renderRatio);
      renderer.shadowMap.enabled = !low && !software;
      renderer.shadowMap.needsUpdate = !low;
      resize();
    },
  };
}














