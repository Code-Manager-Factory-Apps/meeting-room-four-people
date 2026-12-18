import * as THREE from 'three';

const COURTYARD_Y = -6;
const BACKDROP_X = 33;

function makeStandard(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.88,
    metalness: 0.04,
    ...options,
  });
}

function addBox(group, size, position, material, castShadow = false) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addCylinder(group, radiusTop, radiusBottom, height, position, material, segments = 12) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material,
  );
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addBranch(group, start, end, radius, material) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const direction = to.clone().sub(from);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.54, radius, direction.length(), 7),
    material,
  );
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function makeSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#11192f');
  gradient.addColorStop(0.28, '#202747');
  gradient.addColorStop(0.48, '#414d70');
  gradient.addColorStop(0.60, '#7b7184');
  gradient.addColorStop(0.66, '#d18b83');
  gradient.addColorStop(0.72, '#c4827d');
  gradient.addColorStop(0.80, '#695b70');
  gradient.addColorStop(1, '#30384e');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const glow = context.createRadialGradient(512, 665, 12, 512, 665, 410);
  glow.addColorStop(0, 'rgba(255, 190, 148, 0.30)');
  glow.addColorStop(0.36, 'rgba(225, 146, 139, 0.13)');
  glow.addColorStop(1, 'rgba(130, 130, 175, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeHorizonGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, 'rgba(255, 170, 142, 0)');
  gradient.addColorStop(0.36, 'rgba(255, 161, 139, 0.02)');
  gradient.addColorStop(0.58, 'rgba(255, 174, 143, 0.26)');
  gradient.addColorStop(0.74, 'rgba(246, 147, 138, 0.13)');
  gradient.addColorStop(1, 'rgba(218, 147, 151, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makePavingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = '#434b56';
  context.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row += 1) {
    const offset = row % 2 === 0 ? 0 : 32;
    for (let column = -1; column < 8; column += 1) {
      const shade = 62 + ((row * 17 + column * 13) % 12);
      context.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 15})`;
      context.fillRect(column * 64 + offset + 2, row * 64 + 2, 60, 60);
    }
  }
  context.strokeStyle = 'rgba(20, 25, 32, 0.55)';
  context.lineWidth = 2;
  for (let row = 0; row <= 8; row += 1) {
    context.beginPath();
    context.moveTo(0, row * 64);
    context.lineTo(512, row * 64);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 10);
  return texture;
}

function addSky(group) {
  const skyMaterial = new THREE.MeshBasicMaterial({
    map: makeSkyTexture(),
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(70, 38), skyMaterial);
  sky.rotation.y = -Math.PI / 2;
  sky.position.set(BACKDROP_X, 1.8, 0);
  group.add(sky);

  const glowMaterial = new THREE.MeshBasicMaterial({
    map: makeHorizonGlowTexture(),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(70, 8), glowMaterial);
  glow.rotation.y = -Math.PI / 2;
  glow.position.set(BACKDROP_X - 0.3, -0.1, 0);
  group.add(glow);

  const skylineMat = makeStandard(0x252c43, { roughness: 1, metalness: 0 });
  const skylineFarMat = makeStandard(0x30374c, { roughness: 1, metalness: 0 });
  const blocks = [
    { z: -16, height: 7.2, width: 4.8, x: 25.0 },
    { z: -10.8, height: 10.1, width: 4.4, x: 26.0 },
    { z: -5.4, height: 6.1, width: 3.4, x: 24.7 },
    { z: 10.2, height: 8.0, width: 4.5, x: 25.5 },
    { z: 15.0, height: 11.4, width: 4.0, x: 26.5 },
  ];
  blocks.forEach((block, index) => {
    addBox(
      group,
      [2.4, block.height, block.width],
      [block.x, -6 + block.height / 2, block.z],
      index % 2 === 0 ? skylineMat : skylineFarMat,
    );
  });
}

function addNeighbouringBuilding(group) {
  const bodyMat = makeStandard(0x657080, { roughness: 0.92, metalness: 0.06 });
  const facadeMat = makeStandard(0x858b91, { roughness: 0.82, metalness: 0.08 });
  const darkStone = makeStandard(0x3c4653, { roughness: 0.9 });
  const frameMat = makeStandard(0x202935, { roughness: 0.52, metalness: 0.34 });
  const sillMat = makeStandard(0xb4b6b1, { roughness: 0.66, metalness: 0.08 });
  const glassCool = makeStandard(0x455b70, {
    roughness: 0.24,
    metalness: 0.25,
    emissive: 0x172b45,
    emissiveIntensity: 0.3,
  });

  addBox(group, [6.3, 13, 18], [18.15, 0.5, 0], bodyMat);
  addBox(group, [0.17, 12.6, 17.65], [14.96, 0.5, 0], facadeMat);
  addBox(group, [0.55, 0.5, 18.4], [18.1, 7.25, 0], darkStone);

  const floorLevels = [-6, -3.4, -0.8, 1.8, 4.4, 7.0];
  floorLevels.forEach((level, index) => {
    addBox(
      group,
      [0.36, 0.17, 18.5],
      [14.58, level, 0],
      index % 2 === 0 ? sillMat : darkStone,
    );
  });

  [-8.55, -6.1, -3.65, -1.2, 1.25, 3.7, 6.15, 8.55].forEach((z, index) => {
    addBox(
      group,
      [0.29, 12.9, 0.20],
      [14.68, 0.45, z],
      index % 2 === 0 ? darkStone : sillMat,
    );
  });

  const floorCenters = [-4.65, -2.05, 0.55, 3.15, 5.75];
  const windowCentersZ = [-7.35, -4.9, -2.45, 0, 2.45, 4.9, 7.35];
  floorCenters.forEach((windowY, row) => {
    windowCentersZ.forEach((z, column) => {
      const isLit = (row * 5 + column * 3) % 6 !== 1;
      const paneMaterial = isLit
        ? makeStandard(0xd99b64, {
          roughness: 0.36,
          metalness: 0.08,
          emissive: column % 2 === 0 ? 0x9f4d24 : 0x82421f,
          emissiveIntensity: column % 2 === 0 ? 0.95 : 0.68,
        })
        : glassCool;
      const paneHeight = row === 0 ? 1.75 : 1.82;
      const paneWidth = 1.78;
      addBox(group, [0.065, paneHeight, paneWidth], [14.79, windowY, z], paneMaterial);

      const frameX = 14.68;
      addBox(group, [0.14, paneHeight + 0.16, 0.095], [frameX, windowY, z - paneWidth / 2], frameMat);
      addBox(group, [0.14, paneHeight + 0.16, 0.095], [frameX, windowY, z + paneWidth / 2], frameMat);
      addBox(group, [0.14, 0.095, paneWidth + 0.18], [frameX, windowY - paneHeight / 2, z], frameMat);
      addBox(group, [0.14, 0.095, paneWidth + 0.18], [frameX, windowY + paneHeight / 2, z], frameMat);
      addBox(group, [0.16, paneHeight + 0.04, 0.075], [frameX - 0.015, windowY, z], frameMat);
      addBox(group, [0.16, 0.065, paneWidth], [frameX - 0.015, windowY - 0.32, z], frameMat);

      if ((row + column) % 4 === 1) {
        const balconyY = windowY - paneHeight / 2 - 0.16;
        addBox(group, [0.62, 0.12, 1.88], [14.36, balconyY, z], sillMat);
        addBox(group, [0.075, 0.74, 0.075], [14.07, balconyY + 0.40, z - 0.83], frameMat);
        addBox(group, [0.075, 0.74, 0.075], [14.07, balconyY + 0.40, z + 0.83], frameMat);
        addBox(group, [0.075, 0.075, 1.72], [14.07, balconyY + 0.76, z], frameMat);
        addBox(group, [0.04, 0.055, 1.72], [14.07, balconyY + 0.38, z], sillMat);
      }
    });
  });

  addBox(group, [0.42, 0.58, 18.4], [14.47, -5.67, 0], darkStone);
  addBox(group, [0.10, 4.4, 0.72], [14.61, -3.7, 3.1], frameMat);
  addBox(group, [0.08, 3.7, 0.50], [14.54, -3.77, 3.1], makeStandard(0xe4a874, {
    emissive: 0x8d4223,
    emissiveIntensity: 0.65,
    roughness: 0.5,
  }));

  const roofTrim = makeStandard(0xb1b5b4, { roughness: 0.75 });
  addBox(group, [0.8, 0.24, 18.8], [17.9, 7.56, 0], roofTrim);
}

function addTree(group, x, z, scale, phase, materials) {
  const trunkHeight = 10.0 * scale;
  const trunkTop = -6 + trunkHeight;
  addCylinder(
    group,
    0.14 * scale,
    0.34 * scale,
    trunkHeight,
    [x, -6 + trunkHeight / 2, z],
    materials.bark,
    9,
  );

  const branchLevels = [0.57, 0.72, 0.84];
  branchLevels.forEach((fraction, branchIndex) => {
    const y = -6 + trunkHeight * fraction;
    const angle = phase + branchIndex * 1.72;
    const reachX = Math.cos(angle) * 1.12 * scale;
    const reachZ = Math.sin(angle) * 1.3 * scale;
    const start = [x, y, z];
    const end = [x + reachX, Math.min(trunkTop + 0.5, y + 1.0 * scale), z + reachZ];
    addBranch(group, start, end, 0.11 * scale, materials.bark);
  });

  const crownY = -6 + trunkHeight * 0.88;
  const clusters = [
    [-0.36, 0.03, -0.58],
    [0.35, 0.00, -0.48],
    [-0.28, 0.38, 0.38],
    [0.34, 0.35, 0.45],
    [-0.72, -0.34, 0.12],
    [0.72, -0.30, -0.02],
    [0.02, 0.63, -0.04],
    [-0.06, -0.55, -0.08],
  ];
  clusters.forEach(([offsetX, offsetY, offsetZ], index) => {
    const shade = (index + Math.round(phase * 2)) % materials.leaves.length;
    const foliage = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 1),
      materials.leaves[shade],
    );
    foliage.position.set(
      x + offsetX * scale,
      crownY + offsetY * scale,
      z + offsetZ * 1.8 * scale,
    );
    foliage.scale.set(
      (0.78 + (index % 3) * 0.10) * scale,
      (0.70 + (index % 2) * 0.15) * scale,
      (0.86 + (index % 4) * 0.06) * scale,
    );
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    group.add(foliage);
  });
}

function addLandscaping(group) {
  const leafMats = [
    makeStandard(0x244739, { roughness: 1, emissive: 0x10251c, emissiveIntensity: 0.22 }),
    makeStandard(0x31543d, { roughness: 1, emissive: 0x12251b, emissiveIntensity: 0.18 }),
    makeStandard(0x3c6043, { roughness: 1, emissive: 0x182b1e, emissiveIntensity: 0.16 }),
    makeStandard(0x1d3d35, { roughness: 1, emissive: 0x0d1b19, emissiveIntensity: 0.22 }),
  ];
  const treeMaterials = {
    bark: makeStandard(0x493a32, { roughness: 1 }),
    leaves: leafMats,
  };

  [
    [5.9, -6.1, 0.92, 0.2],
    [7.6, -2.9, 0.84, 1.2],
    [6.3, 2.5, 1.0, 2.4],
    [9.5, 6.0, 0.94, 0.7],
    [10.3, -6.5, 0.83, 2.0],
  ].forEach(([x, z, scale, phase]) => addTree(group, x, z, scale, phase, treeMaterials));

  const planterMat = makeStandard(0x565c60, { roughness: 0.93 });
  const soilMat = makeStandard(0x292d2b, { roughness: 1 });
  const shrubMat = makeStandard(0x294838, { roughness: 1, emissive: 0x0a2017, emissiveIntensity: 0.22 });
  const planters = [
    [5.25, -4.0, 2.2, 1.2],
    [8.2, 4.7, 2.1, 1.15],
    [11.4, 0.4, 1.7, 1.05],
  ];
  planters.forEach(([x, z, width, depth], index) => {
    addBox(group, [width, 0.46, depth], [x, COURTYARD_Y + 0.23, z], planterMat);
    addBox(group, [width - 0.16, 0.10, depth - 0.16], [x, COURTYARD_Y + 0.49, z], soilMat);
    for (let shrub = 0; shrub < 5; shrub += 1) {
      const shrubMesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1, 1),
        shrubMat,
      );
      const localX = (shrub - 2) * (width - 0.45) / 5;
      shrubMesh.position.set(x + localX, COURTYARD_Y + 0.88 + (shrub % 2) * 0.1, z + ((shrub + index) % 2 ? 0.20 : -0.18));
      shrubMesh.scale.set(0.36, 0.52, 0.40);
      shrubMesh.castShadow = true;
      group.add(shrubMesh);
    }
  });

  const bollardMetal = makeStandard(0x303840, { roughness: 0.42, metalness: 0.55 });
  const bollardGlow = new THREE.MeshStandardMaterial({
    color: 0xffc98d,
    emissive: 0xff9a5d,
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });
  [[5.4, 0.8], [9.0, -4.2], [12.4, 3.9]].forEach(([x, z]) => {
    addCylinder(group, 0.09, 0.12, 0.72, [x, COURTYARD_Y + 0.36, z], bollardMetal, 10);
    addCylinder(group, 0.13, 0.13, 0.11, [x, COURTYARD_Y + 0.75, z], bollardGlow, 10);
  });
}

function addCafeSet(group, x, z, rotation = 0) {
  const topMat = makeStandard(0x75563d, { roughness: 0.75, metalness: 0.06 });
  const legMat = makeStandard(0x343b40, { roughness: 0.42, metalness: 0.52 });
  const seatMat = makeStandard(0x42494d, { roughness: 0.7, metalness: 0.18 });
  const tableY = COURTYARD_Y + 0.78;
  addCylinder(group, 0.60, 0.60, 0.085, [x, tableY - 0.043, z], topMat, 24);
  addCylinder(group, 0.075, 0.10, 0.66, [x, COURTYARD_Y + 0.39, z], legMat, 12);
  addCylinder(group, 0.30, 0.30, 0.065, [x, COURTYARD_Y + 0.045, z], legMat, 16);

  for (let index = 0; index < 3; index += 1) {
    const angle = rotation + (index * Math.PI * 2) / 3;
    const chairX = x + Math.cos(angle) * 1.05;
    const chairZ = z + Math.sin(angle) * 1.05;
    const chair = new THREE.Group();
    chair.position.set(chairX, 0, chairZ);
    chair.rotation.y = -angle;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.095, 0.48), seatMat);
    seat.position.set(0, COURTYARD_Y + 0.47, 0);
    seat.castShadow = true;
    chair.add(seat);
    addBox(chair, [0.075, 0.68, 0.52], [0.22, COURTYARD_Y + 0.83, 0], seatMat);
    [
      [-0.20, -0.22], [-0.20, 0.20], [0.20, -0.20], [0.20, 0.20],
    ].forEach(([legX, legZ]) => {
      addBox(chair, [0.045, 0.48, 0.045], [legX, COURTYARD_Y + 0.23, legZ], legMat);
    });
    group.add(chair);
  }
}

function addCourtyard(group) {
  const paving = makeStandard(0xffffff, {
    map: makePavingTexture(),
    roughness: 0.93,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(21.3, 25), paving);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(14.75, COURTYARD_Y, 0);
  ground.receiveShadow = true;
  group.add(ground);

  const pathMat = makeStandard(0x72787c, { roughness: 0.9 });
  addBox(group, [10.2, 0.025, 2.15], [9.9, COURTYARD_Y + 0.014, -0.35], pathMat);
  const grassMat = makeStandard(0x33483c, { roughness: 1 });
  addBox(group, [4.1, 0.035, 3.0], [12.5, COURTYARD_Y + 0.018, 6.2], grassMat);
  addBox(group, [3.1, 0.035, 2.0], [13.1, COURTYARD_Y + 0.018, -7.1], grassMat);

  addCafeSet(group, 8.0, 1.8, 0.12);
  addCafeSet(group, 11.5, -4.0, 0.4);
  addCafeSet(group, 12.2, 4.2, -0.2);

  const benchMat = makeStandard(0x51483e, { roughness: 0.78 });
  const benchFrame = makeStandard(0x30373a, { roughness: 0.46, metalness: 0.52 });
  [[9.5, 0.0], [13.7, -5.7]].forEach(([x, z]) => {
    addBox(group, [1.65, 0.10, 0.48], [x, COURTYARD_Y + 0.48, z], benchMat);
    addBox(group, [0.10, 0.56, 0.48], [x, COURTYARD_Y + 0.78, z + 0.17], benchMat);
    addBox(group, [0.08, 0.44, 0.08], [x - 0.62, COURTYARD_Y + 0.23, z], benchFrame);
    addBox(group, [0.08, 0.44, 0.08], [x + 0.62, COURTYARD_Y + 0.23, z], benchFrame);
  });
}

export function createExterior() {
  const group = new THREE.Group();
  group.name = 'Dusk courtyard exterior';
  addSky(group);
  addCourtyard(group);
  addLandscaping(group);
  addNeighbouringBuilding(group);
  return { group };
}
