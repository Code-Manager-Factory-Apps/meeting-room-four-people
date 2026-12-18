import {
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LAYOUT } from './constants.js';

const unitSphere = new SphereGeometry(1, 28, 20);
const axisY = new Vector3(0, 1, 0);

const skinMaterial = new MeshStandardMaterial({
  color: 0xe2baa5,
  roughness: 0.84,
  metalness: 0,
});
const skinLightMaterial = new MeshStandardMaterial({
  color: 0xeac5b2,
  roughness: 0.84,
  metalness: 0,
});
const navyMaterial = new MeshStandardMaterial({
  color: 0x18263a,
  roughness: 0.82,
  metalness: 0,
});
const navyShadeMaterial = new MeshStandardMaterial({
  color: 0x111d2d,
  roughness: 0.86,
  metalness: 0,
});
const shirtMaterial = new MeshStandardMaterial({
  color: 0x7eafd0,
  roughness: 0.84,
  metalness: 0,
});
const shirtLightMaterial = new MeshStandardMaterial({
  color: 0xa6c9df,
  roughness: 0.82,
  metalness: 0,
});
const trouserMaterial = new MeshStandardMaterial({
  color: 0x202a39,
  roughness: 0.9,
  metalness: 0,
});
const shoeMaterial = new MeshStandardMaterial({
  color: 0x171a20,
  roughness: 0.78,
  metalness: 0,
});
const hairMaterial = new MeshStandardMaterial({
  color: 0x2a1f19,
  roughness: 0.76,
  metalness: 0,
});
const hairLightMaterial = new MeshStandardMaterial({
  color: 0x3b2c23,
  roughness: 0.78,
  metalness: 0,
});
const jawShadeMaterial = new MeshStandardMaterial({
  color: 0x3a2c24,
  roughness: 0.9,
  metalness: 0,
});
const buttonMaterial = new MeshStandardMaterial({
  color: 0x9ca5ae,
  roughness: 0.55,
  metalness: 0.15,
});

function addEllipsoid(parent, material, position, scale, rotationZ = 0) {
  const mesh = new Mesh(unitSphere, material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.rotation.z = rotationZ;
  parent.add(mesh);
  return mesh;
}

function addSegment(parent, material, start, end, startRadius, endRadius) {
  const a = new Vector3(start[0], start[1], start[2]);
  const b = new Vector3(end[0], end[1], end[2]);
  const direction = b.clone().sub(a);
  const length = direction.length();
  if (length < 0.001) return;

  const mesh = new Mesh(new CylinderGeometry(startRadius, endRadius, length, 14, 1, false), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(axisY, direction.normalize());
  parent.add(mesh);

  addEllipsoid(parent, material, start, [startRadius, startRadius, startRadius]);
  addEllipsoid(parent, material, end, [endRadius, endRadius, endRadius]);
}

function addShirtShape(parent, points, z, material) {
  const shape = new Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const mesh = new Mesh(new ShapeGeometry(shape), material);
  mesh.position.z = z;
  parent.add(mesh);
  return mesh;
}

function makeBackHairGeometry() {
  const sphere = new SphereGeometry(1, 40, 28);
  const positions = sphere.getAttribute('position');
  const indices = sphere.getIndex();
  const kept = [];

  for (let i = 0; i < indices.count; i += 3) {
    const points = [0, 1, 2].map((offset) => {
      const index = indices.getX(i + offset);
      return [positions.getX(index), positions.getY(index), positions.getZ(index)];
    });
    const centerY = (points[0][1] + points[1][1] + points[2][1]) / 3;
    const centerZ = (points[0][2] + points[1][2] + points[2][2]) / 3;
    // Keep the entire back, crown, and rear sides; trim the front opening so
    // nothing clips through the photo-UV face mask.
    if (centerZ > 0.16 && centerY < 0.62) continue;
    for (const point of points) kept.push(point[0], point[1], point[2]);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(kept, 3));
  geometry.computeVertexNormals();
  sphere.dispose();
  return geometry;
}

function addHair(headGroup) {
  const backHair = new Mesh(makeBackHairGeometry(), hairMaterial);
  backHair.position.set(0, 0.014, -0.086);
  backHair.scale.set(0.096, 0.118, 0.098);
  headGroup.add(backHair);

  // Side-swept crown and soft layered hairline matching the portrait photo.
  addEllipsoid(headGroup, hairMaterial, [-0.004, 0.118, -0.036], [0.088, 0.042, 0.078], -0.08);
  addEllipsoid(headGroup, hairLightMaterial, [0.022, 0.112, 0.008], [0.056, 0.024, 0.032], -0.16);
  addEllipsoid(headGroup, hairMaterial, [-0.034, 0.109, 0.002], [0.046, 0.022, 0.030], 0.14);

  // Tapered rear-temple locks stay cleanly behind the face contour.
  for (const side of [-1, 1]) {
    addEllipsoid(headGroup, hairMaterial, [side * 0.082, 0.046, -0.068], [0.017, 0.048, 0.028], side * -0.08);
    addEllipsoid(headGroup, hairMaterial, [side * 0.081, -0.016, -0.094], [0.016, 0.042, 0.026], side * 0.06);
  }

  // Dark tucked under-jaw shadow strictly behind the chin (local z <= -0.034).
  addEllipsoid(headGroup, jawShadeMaterial, [0, -0.084, -0.068], [0.062, 0.022, 0.034]);
}

function closeInteriorFaceHoles(geometry) {
  const indexAttr = geometry.getIndex();
  const posAttr = geometry.getAttribute('position');
  const uvAttr = geometry.getAttribute('uv');
  if (!indexAttr || !posAttr || !uvAttr) return;

  const indices = Array.from(indexAttr.array);
  const edgeCounts = new Map();
  const directedEdges = [];
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [indices[i], indices[i + 1], indices[i + 2]];
    for (let e = 0; e < 3; e += 1) {
      const a = tri[e];
      const b = tri[(e + 1) % 3];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
      directedEdges.push([a, b, key]);
    }
  }

  const nextVertex = new Map();
  for (const [a, b, key] of directedEdges) {
    if (edgeCounts.get(key) === 1) nextVertex.set(a, b);
  }

  const visited = new Set();
  const loops = [];
  for (const start of nextVertex.keys()) {
    if (visited.has(start)) continue;
    const loop = [];
    let current = start;
    while (current !== undefined && !visited.has(current)) {
      visited.add(current);
      loop.push(current);
      current = nextVertex.get(current);
    }
    if (loop.length >= 3) loops.push(loop);
  }

  if (loops.length <= 1) return;
  loops.sort((a, b) => b.length - a.length);
  const interiorLoops = loops.slice(1);

  const posArray = Array.from(posAttr.array);
  const uvArray = Array.from(uvAttr.array);
  let nextIndex = posAttr.count;

  for (const loop of interiorLoops) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    let cu = 0;
    let cv = 0;
    for (const v of loop) {
      cx += posAttr.getX(v);
      cy += posAttr.getY(v);
      cz += posAttr.getZ(v);
      cu += uvAttr.getX(v);
      cv += uvAttr.getY(v);
    }
    const count = loop.length;
    cx /= count;
    cy /= count;
    cz /= count;
    cu /= count;
    cv /= count;

    // Slightly recess eye centers so eyelids curve softly around the photo eyes.
    const zInset = cy > 0 ? -0.008 : 0;
    posArray.push(cx, cy, cz + zInset);
    uvArray.push(cu, cv);
    const centerIdx = nextIndex;
    nextIndex += 1;

    for (let i = 0; i < count; i += 1) {
      const a = loop[i];
      const b = loop[(i + 1) % count];
      const ax = posArray[a * 3] - cx;
      const ay = posArray[a * 3 + 1] - cy;
      const bx = posArray[b * 3] - cx;
      const by = posArray[b * 3 + 1] - cy;
      // Ensure the triangle normal points toward +Z (front of face).
      if (ax * by - ay * bx >= 0) indices.push(centerIdx, a, b);
      else indices.push(centerIdx, b, a);
    }
  }

  geometry.setAttribute('position', new Float32BufferAttribute(posArray, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvArray, 2));
  geometry.setIndex(indices);
}

function syncSkinToneFromTexture(texture) {
  const image = texture?.image;
  if (!image || typeof document === 'undefined') return;
  try {
    const sampleCanvas = document.createElement('canvas');
    const size = 64;
    sampleCanvas.width = size;
    sampleCanvas.height = size;
    const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, size, size);

    // Sample clean cheek & lower-neck skin pixels from the portrait photo.
    const regions = [
      [0.34, 0.56],
      [0.63, 0.56],
      [0.48, 0.86],
    ];
    let r = 0;
    let g = 0;
    let b = 0;
    let total = 0;
    for (const [u, v] of regions) {
      const x = Math.max(0, Math.min(size - 5, Math.round(u * size) - 2));
      const y = Math.max(0, Math.min(size - 5, Math.round(v * size) - 2));
      const pixels = ctx.getImageData(x, y, 5, 5).data;
      for (let i = 0; i < pixels.length; i += 4) {
        r += pixels[i];
        g += pixels[i + 1];
        b += pixels[i + 2];
        total += 1;
      }
    }
    if (!total) return;
    const avgR = Math.round((r / total) * 0.96);
    const avgG = Math.round((g / total) * 0.94);
    const avgB = Math.round((b / total) * 0.93);
    skinMaterial.color.setRGB(avgR / 255, avgG / 255, avgB / 255, SRGBColorSpace);
    skinLightMaterial.color.setRGB(
      Math.min(1, (avgR * 1.04) / 255),
      Math.min(1, (avgG * 1.04) / 255),
      Math.min(1, (avgB * 1.04) / 255),
      SRGBColorSpace,
    );
  } catch {
    // Keep calibrated fallback skin colors if canvas sampling is unavailable.
  }
}

function addFaceAndHair(headGroup) {
  const cranium = addEllipsoid(headGroup, skinMaterial, [0, 0.012, -0.095], [0.084, 0.102, 0.062]);
  cranium.renderOrder = 0;

  for (const side of [-1, 1]) {
    addEllipsoid(headGroup, skinMaterial, [side * 0.090, 0.008, -0.090], [0.014, 0.028, 0.015]);
    addEllipsoid(headGroup, skinLightMaterial, [side * 0.093, 0.008, -0.086], [0.006, 0.014, 0.007]);
  }

  addHair(headGroup);

  const loader = new GLTFLoader();
  return loader.loadAsync('./assets/portrait-face.glb').then((gltf) => {
    const faceRoot = new Group();
    faceRoot.name = 'photo-uv-face';
    faceRoot.scale.setScalar(0.205);
    faceRoot.renderOrder = 2;

    let sampledTexture = null;
    gltf.scene.traverse((child) => {
      if (!child.isMesh) return;
      closeInteriorFaceHoles(child.geometry);
      child.geometry.computeVertexNormals();
      const sourceMaterials = Array.isArray(child.material) ? child.material : [child.material];
      const fittedMaterials = sourceMaterials.map((sourceMaterial) => {
        const material = sourceMaterial.clone();
        material.side = DoubleSide;
        material.roughness = 0.84;
        material.metalness = 0;
        if (material.map) {
          material.map.colorSpace = SRGBColorSpace;
          if (!sampledTexture) sampledTexture = material.map;
        }
        material.needsUpdate = true;
        return material;
      });
      child.material = Array.isArray(child.material) ? fittedMaterials : fittedMaterials[0];
      child.frustumCulled = false;
    });

    if (sampledTexture) syncSkinToneFromTexture(sampledTexture);

    faceRoot.add(gltf.scene);
    headGroup.add(faceRoot);
    return faceRoot;
  });
}

function addBody(group) {
  const breathingGroup = new Group();
  breathingGroup.name = 'blazer-breathing';
  group.add(breathingGroup);

  // Seated hips, relaxed thighs, and lower legs sit naturally over the chair.
  addEllipsoid(group, trouserMaterial, [0, 0.535, -0.012], [0.245, 0.135, 0.18]);
  for (const side of [-1, 1]) {
    addSegment(group, trouserMaterial, [side * 0.115, 0.515, 0.015], [side * 0.125, 0.475, 0.345], 0.105, 0.092);
    addEllipsoid(group, trouserMaterial, [side * 0.125, 0.477, 0.345], [0.095, 0.086, 0.105]);
    addSegment(group, trouserMaterial, [side * 0.125, 0.445, 0.35], [side * 0.13, 0.135, 0.40], 0.071, 0.055);
    addEllipsoid(group, shoeMaterial, [side * 0.13, 0.083, 0.475], [0.082, 0.052, 0.135]);
  }

  addEllipsoid(breathingGroup, navyMaterial, [0, 0.835, -0.025], [0.275, 0.323, 0.184]);
  addEllipsoid(breathingGroup, navyMaterial, [0, 1.020, -0.020], [0.292, 0.125, 0.175]);
  addEllipsoid(breathingGroup, shirtMaterial, [0, 0.843, 0.151], [0.087, 0.222, 0.014]);

  // Light blue shirt placket and folded collar peek through the open blazer.
  addShirtShape(breathingGroup, [
    [-0.110, 1.105], [-0.054, 1.022], [0, 0.942], [0.054, 1.022],
    [0.110, 1.105], [0.084, 0.716], [-0.084, 0.716],
  ], 0.161, shirtMaterial);
  addShirtShape(breathingGroup, [[-0.060, 1.105], [-0.008, 1.045], [-0.037, 0.986], [-0.132, 1.080]], 0.177, shirtLightMaterial);
  addShirtShape(breathingGroup, [[0.060, 1.105], [0.008, 1.045], [0.037, 0.986], [0.132, 1.080]], 0.177, shirtLightMaterial);

  // Two clean lapel planes frame the shirt without hiding its collar.
  addShirtShape(breathingGroup, [
    [-0.248, 1.075], [-0.150, 1.132], [-0.058, 1.035], [-0.010, 0.959],
    [-0.094, 0.826], [-0.184, 0.963],
  ], 0.185, navyShadeMaterial);
  addShirtShape(breathingGroup, [
    [0.248, 1.075], [0.150, 1.132], [0.058, 1.035], [0.010, 0.959],
    [0.094, 0.826], [0.184, 0.963],
  ], 0.185, navyMaterial);
  for (const y of [0.827, 0.765]) {
    addEllipsoid(breathingGroup, buttonMaterial, [0.012, y, 0.186], [0.006, 0.006, 0.003]);
  }

  // Tapered skin-matched neck rises from the open collar into the skull base,
  // staying strictly behind the chin and beard without a protruding cap.
  const neckStart = new Vector3(0, 1.015, -0.018);
  const neckEnd = new Vector3(0, 1.225, -0.036);
  const neckDir = neckEnd.clone().sub(neckStart);
  const neckMesh = new Mesh(new CylinderGeometry(0.043, 0.052, neckDir.length(), 20, 1, false), skinMaterial);
  neckMesh.position.copy(neckStart).add(neckEnd).multiplyScalar(0.5);
  neckMesh.quaternion.setFromUnitVectors(axisY, neckDir.normalize());
  breathingGroup.add(neckMesh);

  // Sleeved arms reach past the chair edge and settle at tabletop height.
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.238, 1.014, -0.010];
    const elbow = [side * 0.316, 0.870, 0.245];
    const wrist = [side * 0.208, 0.780, 0.474];
    addSegment(breathingGroup, navyMaterial, shoulder, elbow, 0.087, 0.075);
    addEllipsoid(breathingGroup, navyMaterial, elbow, [0.079, 0.078, 0.078]);
    addSegment(breathingGroup, navyMaterial, elbow, wrist, 0.072, 0.054);
    addEllipsoid(breathingGroup, shirtLightMaterial, [side * 0.208, 0.780, 0.458], [0.057, 0.027, 0.025]);

    const palm = [side * 0.190, 0.775, 0.520];
    addEllipsoid(breathingGroup, skinMaterial, palm, [0.052, 0.024, 0.065], side * -0.08);
    for (let finger = 0; finger < 4; finger += 1) {
      const spread = (finger - 1.5) * 0.021;
      const start = [palm[0] + spread, 0.771, 0.548];
      const end = [palm[0] + spread * 1.22, 0.768, 0.600 - Math.abs(finger - 1.5) * 0.008];
      addSegment(breathingGroup, skinMaterial, start, end, 0.0085, 0.007);
    }
    addSegment(breathingGroup, skinMaterial, [palm[0] + side * 0.040, 0.775, 0.515], [palm[0] + side * 0.058, 0.772, 0.558], 0.010, 0.008);
  }

  return breathingGroup;
}

/** Build the photo-likeness character seated at the near-left laptop position. */
export async function createMainMan(textures) {
  void textures;
  const group = new Group();
  group.name = 'main-man';
  group.position.set(LAYOUT.leftSeatsX[0], 0, LAYOUT.leftSeatsZ);

  const headGroup = new Group();
  headGroup.name = 'main-man-head';
  headGroup.position.set(0, 1.31, 0.042);
  headGroup.rotation.x = 0.025;
  group.add(headGroup);

  const breathingGroup = addBody(group);
  await addFaceAndHair(headGroup);

  const baseHeadY = headGroup.position.y;
  return {
    group,
    headGroup,
    update(t) {
      const time = Number.isFinite(t) ? t : 0;
      const breath = Math.sin(time * 1.35);
      breathingGroup.position.y = 0.0035 * breath;
      breathingGroup.scale.y = 1 + 0.0045 * breath;
      headGroup.position.y = baseHeadY + 0.003 * breath;
      headGroup.rotation.y = 0.012 * Math.sin(time * 0.48);
    },
  };
}
