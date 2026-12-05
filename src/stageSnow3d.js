import * as T from 'three';

export function createStageSnow(set, scene) {
  const deck = set.getObjectByName('StageDeck');
  if (!deck) return null;
  set.updateWorldMatrix(true, true);
  const bounds = new T.Box3().setFromObject(deck);
  const surfaces = [deck, set.getObjectByName('WoodStool'), set.getObjectByName('IronFence')].filter(Boolean);
  const ray = new T.Raycaster();
  const downward = new T.Vector3(0, -1, 0);
  const origin = new T.Vector3();
  const top = Math.max(...surfaces.map(surface => new T.Box3().setFromObject(surface).max.y)) + 3.8;
  const flakes = Array.from({ length: 440 }, () => ({}));
  const positions = new Float32Array(flakes.length * 3);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
  const flakeMaterial = new T.PointsMaterial({ color: 0xf3f7ff, size: .063, transparent: true, opacity: .76, depthWrite: false });
  flakeMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>',
      'diffuseColor.a *= 1.0 - smoothstep(0.31, 0.50, length(gl_PointCoord - 0.5));');
  };
  const falling = new T.Points(geometry, flakeMaterial);
  falling.frustumCulled = false;

  const powder = new T.InstancedMesh(new T.CircleGeometry(1, 9).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xd2d8df, transparent: true, opacity: .38, depthWrite: false }), 860);
  powder.count = 0;
  powder.frustumCulled = false;
  powder.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(falling, powder);

  const patch = new T.Object3D();
  let visible = false;
  let deposits = 0;

  function spawn(flake, initial = false) {
    flake.x = T.MathUtils.lerp(bounds.min.x, bounds.max.x, Math.random());
    flake.z = T.MathUtils.lerp(bounds.min.z, bounds.max.z, Math.random());
    origin.set(flake.x, top, flake.z);
    ray.set(origin, downward);
    const hit = ray.intersectObjects(surfaces, true)[0];
    flake.ground = hit?.point.y ?? bounds.max.y;
    flake.y = initial ? T.MathUtils.lerp(flake.ground, top, Math.random()) : top;
    flake.speed = .62 + Math.random() * 1.1;
    flake.phase = Math.random() * Math.PI * 2;
    flake.age = 0;
  }

  function land(flake) {
    const radius = .029 + Math.random() * .075;
    patch.position.set(flake.x, flake.ground + .008 + Math.random() * .004, flake.z);
    patch.scale.set(radius, 1, radius * (.57 + Math.random() * .6));
    patch.rotation.y = flake.phase;
    patch.updateMatrix();
    powder.setMatrixAt(deposits % powder.instanceMatrix.count, patch.matrix);
    deposits++;
    powder.count = Math.min(deposits, powder.instanceMatrix.count);
    powder.instanceMatrix.needsUpdate = true;
  }

  return function update(dt, active, reduced) {
    falling.visible = active && !reduced;
    powder.visible = active;
    if (!active || reduced) return;
    if (!visible) {
      for (const flake of flakes) spawn(flake, true);
      visible = true;
    }
    const step = Math.min(.12, dt);
    for (const [index, flake] of flakes.entries()) {
      flake.age += step;
      flake.y -= flake.speed * step;
      if (flake.y <= flake.ground) {
        land(flake);
        spawn(flake);
      }
      const sway = Math.min(.22, (flake.y - flake.ground) * .23);
      positions[index * 3] = flake.x + Math.sin(flake.age * 1.4 + flake.phase) * sway;
      positions[index * 3 + 1] = flake.y;
      positions[index * 3 + 2] = flake.z + Math.cos(flake.age + flake.phase) * sway;
    }
    geometry.attributes.position.needsUpdate = true;
  };
}
