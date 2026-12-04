import * as T from 'three';

const COLS = 4;
const CELL_W = 384;
const CELL_H = 192;
const VARIANTS = 12;
const PAD = 6;

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function textureAtlas() {
  const width = CELL_W * COLS;
  const height = CELL_H * (VARIANTS / COLS);
  const canvas = () => Object.assign(document.createElement('canvas'), { width, height });
  const colorCanvas = canvas();
  const normalCanvas = canvas();
  const carving = canvas().getContext('2d', { willReadFrequently: true });
  carving.strokeStyle = '#fff';
  carving.lineJoin = 'round';
  carving.lineCap = 'round';
  for (const variant of [10, 11]) {
    const x = (variant % COLS) * CELL_W;
    const y = Math.floor(variant / COLS) * CELL_H + CELL_H * .52;
    carving.lineWidth = variant === 10 ? 3.2 : 2.5;
    carving.beginPath();
    carving.moveTo(x + 28, y + 4);
    for (let i = 0; i < 4; i += 1) {
      const base = x + 35 + i * 77;
      carving.bezierCurveTo(base + 7, y - 2, base + 19, y - 34, base + 39, y - 24);
      carving.bezierCurveTo(base + 62, y - 15, base + 81, y + 25, base + 40, y + 15);
      carving.bezierCurveTo(base + 18, y + 9, base + 29, y - 8, base + 47, y + 1);
      carving.bezierCurveTo(base + 57, y + 5, base + 65, y + 19, base + 84, y + 3);
    }
    carving.stroke();
    if (variant === 11) {
      carving.globalAlpha = .56;
      for (const offset of [-40, 40]) {
        carving.beginPath();
        carving.moveTo(x + 25, y + offset);
        carving.lineTo(x + CELL_W - 25, y + offset);
        carving.stroke();
      }
      carving.globalAlpha = 1;
    }
  }
  const marks = carving.getImageData(0, 0, width, height).data;
  const color = colorCanvas.getContext('2d');
  const normal = normalCanvas.getContext('2d');
  const colors = color.createImageData(width, height);
  const normals = normal.createImageData(width, height);
  const random = seededRandom(19073);
  const elevations = new Float32Array(CELL_W * CELL_H);
  const sampleGrid = (grid, cols, rows, u, v) => {
    const x = u * (cols - 1), y = v * (rows - 1);
    const i = Math.min(cols - 2, Math.floor(x)), j = Math.min(rows - 2, Math.floor(y));
    const a = i + j * cols;
    const smooth = t => t * t * (3 - 2 * t);
    return T.MathUtils.lerp(
      T.MathUtils.lerp(grid[a], grid[a + 1], smooth(x - i)),
      T.MathUtils.lerp(grid[a + cols], grid[a + cols + 1], smooth(x - i)), smooth(y - j));
  };
  const colorBases = [128,137,140,145,133,150,135,142,125,138,135,140];

  for (let tile = 0; tile < VARIANTS; tile += 1) {
    const originX = tile % COLS * CELL_W;
    const originY = Math.floor(tile / COLS) * CELL_H;
    const grains = Float32Array.from({length: 96 * 34}, random);
    const ridges = Float32Array.from({length: 31 * 12}, random);
    const patches = Float32Array.from({length: 10 * 6}, random);
    const pitting = tile % 5 === 3 ? .58 : 1;
    for (let y = 0; y < CELL_H; y += 1) {
      for (let x = 0; x < CELL_W; x += 1) {
        const u = x / (CELL_W - 1), v = y / (CELL_H - 1);
        const source = 4 * ((originY + y) * width + originX + x);
        const broad = sampleGrid(patches, 10, 6, u, v) - .5;
        const ridge = sampleGrid(ridges, 31, 12, u, v) - .5;
        const grain = sampleGrid(grains, 96, 34, u, v);
        const fleck = random() - .5;
        const pit = Math.max(0, grain - .60);
        const mark = marks[source + 3] / 255;
        const edgeWear = Math.max(0, 1 - Math.min(x, y * 1.3, CELL_W - 1 - x, (CELL_H - 1 - y) * 1.3) / 20);
        const weathered = colorBases[tile] + broad * 31 + ridge * 21 + (grain - .5) * 26 + fleck * 20
          - pit * 42 * pitting - mark * 49 + edgeWear * 8;
        elevations[y * CELL_W + x] = broad * .57 + ridge * .52 - pit * 1.05 * pitting + (grain - .5) * .20
          + fleck * .125 * pitting - mark * .40 - edgeWear * .11;
        colors.data[source] = weathered + 4;
        colors.data[source + 1] = weathered + 1;
        colors.data[source + 2] = weathered - 5;
        colors.data[source + 3] = 255;
      }
    }
    for (let y = 0; y < CELL_H; y += 1) {
      for (let x = 0; x < CELL_W; x += 1) {
        const dx = elevations[y * CELL_W + Math.min(CELL_W - 1, x + 1)] - elevations[y * CELL_W + Math.max(0, x - 1)];
        const dy = elevations[Math.min(CELL_H - 1, y + 1) * CELL_W + x] - elevations[Math.max(0, y - 1) * CELL_W + x];
        const length = Math.hypot(dx * 2.4, dy * 3.0, 1);
        const source = 4 * ((originY + y) * width + originX + x);
        normals.data[source] = 128 - dx * 2.4 * 127 / length;
        normals.data[source + 1] = 128 + dy * 3.0 * 127 / length;
        normals.data[source + 2] = 128 + 127 / length;
        normals.data[source + 3] = 255;
      }
    }
  }
  color.putImageData(colors, 0, 0);
  normal.putImageData(normals, 0, 0);
  const map = new T.CanvasTexture(colorCanvas);
  map.colorSpace = T.SRGBColorSpace;
  return {map, normalMap: new T.CanvasTexture(normalCanvas)};
}

function stoneGeometry(variant, random) {
  // Three rings form faceted, uneven chamfers instead of straight box edges.
  const outline = [[-.45,-.5],[-.15,-.5],[.20,-.5],[.445,-.5],[.50,-.39],[.50,.32],
    [.45,.50],[.11,.50],[-.23,.50],[-.45,.50],[-.50,.32],[-.50,-.35]];
  const bounds = outline.map(([x,z]) => [x + (random() - .5) * .017, z + (random() - .5) * .035]);
  const rings = [[.985,-.50],[1,-.16],[.963,.50]];
  const positions = [], uv = [];
  const atlasRows = VARIANTS / COLS;
  const vertex = ([x,y,z]) => {
    positions.push(x,y,z);
    uv.push((variant % COLS + (PAD + (.5 + x) * (CELL_W - PAD * 2)) / CELL_W) / COLS,
      1 - (Math.floor(variant / COLS) + (PAD + (.5 + z) * (CELL_H - PAD * 2)) / CELL_H) / atlasRows);
  };
  const at = (ring, index) => {
    const [x,z] = bounds[index];
    const [scale,y] = rings[ring];
    return [x * scale, y, z * scale];
  };
  for (let i = 0; i < bounds.length; i += 1) {
    const j = (i + 1) % bounds.length;
    vertex([0,.50,0]); vertex(at(2,j)); vertex(at(2,i));
    for (let ring = 0; ring < 2; ring += 1) {
      vertex(at(ring,i)); vertex(at(ring+1,i)); vertex(at(ring+1,j));
      vertex(at(ring,i)); vertex(at(ring+1,j)); vertex(at(ring,j));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function layStonePlaza(parent) {
  const group = new T.Group();
  group.name = '长条凿面石板广场';
  parent.add(group);
  const material = new T.MeshStandardMaterial({ ...textureAtlas(), roughness: .88, normalScale: new T.Vector2(.94,.94) });
  material.map.anisotropy = 8;
  material.normalMap.anisotropy = 8;
  const mortar = new T.Mesh(
    new T.BoxGeometry(82,.029,20.2),
    new T.MeshStandardMaterial({color: 0x504941, roughness: .99}));
  mortar.name = '铺石底部填缝砂浆';
  mortar.position.set(0,.033,40.02);
  group.add(mortar);
  const random = seededRandom(4202);
  const batches = Array.from({length: VARIANTS}, () => []);
  let row = 0;
  for (let z = 30.1; z < 50.0; row += 1) {
    const depth = Math.min(50.04 - z, .46 + random() * .24);
    if (depth < .18) break;
    const centerZ = z + depth / 2;
    // Work around the existing entrance stairs and lateral ramps.
    let strips = [[-41,41]];
    if (z < 47.04) strips = [[-41,-11.10],[-8.90,8.90],[11.10,41]];
    if (z < 37.04) strips = [[-41,-11.10],[-8.90,-7.08],[7.08,8.90],[11.10,41]];
    if (z < 33.05) strips = [[-41,-11.55],[11.55,41]];
    for (const [start,end] of strips) {
      let x = start;
      let first = true;
      while (x < end - .15) {
        const width = Math.min(end - x, first ? .55 + (row % 3) * .39 + random() * .48 : 1.08 + random() * 1.57);
        const centerX = x + width * .5;
        const patterned = width > 1.30 && Math.abs(centerX) < 6.8 && (row % 10 === 2 || random() > .975);
        const variant = patterned ? 10 + (row % 2) : Math.floor(random() * 10);
        const joint = .031 + random() * .023;
        batches[variant].push({
          center: [centerX, .064 + random() * .010, centerZ],
          size: [Math.max(.12,width-joint),.052,depth-joint],
          angle: (random() - .5) * .016,
        });
        x += width;
        first = false;
      }
    }
    z += depth;
  }
  const pose = new T.Object3D();
  for (const [index, batch] of batches.entries()) {
    if (!batch.length) continue;
    const mesh = new T.InstancedMesh(stoneGeometry(index, random), material, batch.length);
    mesh.name = index >= 10 ? '浅刻卷草纹石板' : '灰褐粗凿石板';
    batch.forEach(({center,size,angle}, i) => {
      pose.position.set(...center);
      pose.scale.set(...size);
      pose.rotation.y = angle;
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    });
    group.add(mesh);
  }
}