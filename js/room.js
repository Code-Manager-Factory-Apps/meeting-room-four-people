import * as THREE from 'three';
import { COLORS, LAYOUT, ROOM } from './constants.js';

/**
 * Builds the 7.4m x 5.2m x 2.7m meeting room shell, glossy tiled floor,
 * left wall blind + AC + wood accent, window wall with mullions & 40%-lowered
 * blinds, right-wall Alpine+SELISE poster, front glass entrance door +
 * corridor + MEETING ROOM plaque, isolated ceilingGroup, and balanced lighting.
 */
export function createRoom(textures) {
  const group = new THREE.Group();
  group.name = 'roomGroup';

  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'ceilingGroup';

  const wallMat = new THREE.MeshStandardMaterial({
    color: COLORS.wallMatte,
    roughness: 0.88,
    metalness: 0.02,
  });

  const mullionMat = new THREE.MeshStandardMaterial({
    color: COLORS.mullionBlack,
    roughness: 0.45,
    metalness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe8f0,
    transparent: true,
    opacity: 0.16,
    roughness: 0.06,
    metalness: 0.05,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: COLORS.chrome,
    roughness: 0.22,
    metalness: 0.88,
  });

  // 1. Glossy tiled floor
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: textures.floor,
    roughnessMap: textures.floorRoughness,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    reflectivity: 0.65,
  });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM.width, ROOM.depth),
    floorMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'floor';
  group.add(floor);

  // 2. Left-in-photo wall (z = -2.6, behind main man) — NO DOOR
  const wallThick = 0.12;
  const leftWall = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM.width + wallThick * 2, ROOM.height, wallThick),
    wallMat
  );
  leftWall.position.set(0, ROOM.height / 2, -ROOM.halfD - wallThick / 2);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  buildLeftWallFeatures(group, textures, mullionMat);

  // 3. Right-in-photo wall (z = +2.6) + Alpine/SELISE poster
  const rightWall = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM.width + wallThick * 2, ROOM.height, wallThick),
    wallMat
  );
  rightWall.position.set(0, ROOM.height / 2, ROOM.halfD + wallThick / 2);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  const posterMesh = buildPoster(group, textures, mullionMat);

  // 4. Baseboards along solid walls
  addBaseboard(group, ROOM.width, 0.08, 0.015, 0, 0.04, -ROOM.halfD + 0.008, 0);
  addBaseboard(group, ROOM.width, 0.08, 0.015, 0, 0.04, ROOM.halfD - 0.008, 0);

  // 5. Window wall (x = +3.7) with mullions, glass panes & 40%-lowered blinds
  buildWindowWall(group, textures, wallMat, mullionMat, glassMat);

  // 6. Front / Entrance wall (x = -3.7) with glass door, corridor & plaque
  const { doorGroup, plaqueMesh } = buildEntranceWall(
    group,
    textures,
    wallMat,
    mullionMat,
    glassMat,
    chromeMat,
    floorMat,
    wallThick
  );

  // 7. Ceiling group (acoustic grid, 4 AC cassettes, downlights, 3 pendants, track)
  buildCeiling(ceilingGroup, textures, mullionMat);
  group.add(ceilingGroup);

  // 8. Balanced warm interior + cool dusk window lighting
  const lights = buildLights(group);

  return {
    group,
    ceilingGroup,
    lights,
    doorGroup,
    posterMesh,
    plaqueMesh,
  };
}

function addBaseboard(parent, w, h, d, x, y, z, rotY) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xc2c6ca,
    roughness: 0.65,
    metalness: 0.05,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function buildLeftWallFeatures(group, textures, mullionMat) {
  const { leftBlind, leftAC } = LAYOUT;
  const blindW = leftBlind.width;
  const blindH = leftBlind.yMax - leftBlind.yMin;
  const blindCenterY = (leftBlind.yMin + leftBlind.yMax) / 2;

  // Dark backing recess behind the left-wall roller blind frame
  const backing = new THREE.Mesh(
    new THREE.PlaneGeometry(blindW + 0.08, blindH + 0.08),
    new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.5 })
  );
  backing.position.set(leftBlind.xCenter, blindCenterY, -ROOM.halfD + 0.008);
  group.add(backing);

  // White roller blind panel
  const blindPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(blindW, blindH),
    new THREE.MeshStandardMaterial({
      map: textures.leftBlind,
      color: COLORS.blindWhite,
      roughness: 0.76,
      metalness: 0.02,
    })
  );
  blindPanel.position.set(leftBlind.xCenter, blindCenterY, leftBlind.z);
  blindPanel.receiveShadow = true;
  group.add(blindPanel);

  // Black frame around the tall blind panel
  const frameT = 0.045;
  const frameD = 0.05;
  const topBar = new THREE.Mesh(
    new THREE.BoxGeometry(blindW + frameT * 2, frameT, frameD),
    mullionMat
  );
  topBar.position.set(leftBlind.xCenter, leftBlind.yMax + frameT / 2, leftBlind.z);
  group.add(topBar);

  const botBar = new THREE.Mesh(
    new THREE.BoxGeometry(blindW + frameT * 2, frameT, frameD),
    mullionMat
  );
  botBar.position.set(leftBlind.xCenter, leftBlind.yMin - frameT / 2, leftBlind.z);
  group.add(botBar);

  for (const side of [-1, 1]) {
    const stile = new THREE.Mesh(
      new THREE.BoxGeometry(frameT, blindH, frameD),
      mullionMat
    );
    stile.position.set(
      leftBlind.xCenter + side * (blindW / 2 + frameT / 2),
      blindCenterY,
      leftBlind.z
    );
    group.add(stile);
  }

  // High split AC unit above the left blind
  const acGroup = new THREE.Group();
  acGroup.position.set(leftAC.x, leftAC.y, leftAC.z);

  const acBody = new THREE.Mesh(
    new THREE.BoxGeometry(leftAC.width, leftAC.height, leftAC.depth),
    new THREE.MeshStandardMaterial({
      color: COLORS.acWhite,
      roughness: 0.35,
      metalness: 0.06,
    })
  );
  acBody.castShadow = true;
  acBody.receiveShadow = true;
  acGroup.add(acBody);

  // Bottom louver vent strip
  const vent = new THREE.Mesh(
    new THREE.BoxGeometry(leftAC.width - 0.08, 0.045, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x353940, roughness: 0.6 })
  );
  vent.position.set(0, -leftAC.height / 2 + 0.04, leftAC.depth / 2 + 0.005);
  acGroup.add(vent);

  // Subtle status LED
  const led = new THREE.Mesh(
    new THREE.CircleGeometry(0.008, 12),
    new THREE.MeshBasicMaterial({ color: 0x5ce08a })
  );
  led.position.set(leftAC.width / 2 - 0.08, -0.02, leftAC.depth / 2 + 0.003);
  acGroup.add(led);

  group.add(acGroup);

  // Vertical dark-wood accent strip at far-left window corner (3.48, 1.35, -2.55)
  const woodStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, ROOM.height, 0.06),
    new THREE.MeshStandardMaterial({
      map: textures.oakWarm,
      color: 0x5e412e,
      roughness: 0.58,
      metalness: 0.04,
    })
  );
  woodStrip.position.set(3.48, ROOM.height / 2, -2.55);
  woodStrip.castShadow = true;
  woodStrip.receiveShadow = true;
  group.add(woodStrip);
}

function buildPoster(group, textures, mullionMat) {
  const { poster } = LAYOUT;

  // Slim dark frame backing
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(poster.width + 0.04, poster.height + 0.04, 0.02),
    mullionMat
  );
  frame.position.set(poster.x, poster.y, poster.z + 0.01);
  frame.castShadow = true;
  group.add(frame);

  // Poster face (rotation.y = Math.PI faces -Z into room, right-reading)
  const posterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(poster.width, poster.height),
    new THREE.MeshStandardMaterial({
      map: textures.poster,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  posterMesh.position.set(poster.x, poster.y, poster.z - 0.002);
  posterMesh.rotation.y = Math.PI;
  posterMesh.name = 'posterMesh';
  group.add(posterMesh);

  return posterMesh;
}

function buildWindowWall(group, textures, wallMat, mullionMat, glassMat) {
  const winX = ROOM.halfW;
  const bayHalfZ = 2.45;
  const sillH = 0.12;
  const headerH = 0.08;

  // Corner pilasters
  for (const zSign of [-1, 1]) {
    const pilaster = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, ROOM.height, 0.18),
      wallMat
    );
    pilaster.position.set(winX + 0.04, ROOM.height / 2, zSign * (ROOM.halfD - 0.08));
    group.add(pilaster);
  }

  // Low sill & top header
  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, sillH, ROOM.depth),
    mullionMat
  );
  sill.position.set(winX, sillH / 2, 0);
  group.add(sill);

  const header = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, headerH, ROOM.depth),
    mullionMat
  );
  header.position.set(winX, ROOM.height - headerH / 2, 0);
  group.add(header);

  // Vertical mullions (ends, center divider, and intermediate bay mullions)
  const mullionZs = [-bayHalfZ, -1.22, 0, 1.22, bayHalfZ];
  const paneH = ROOM.height - sillH - headerH;
  const paneCenterY = sillH + paneH / 2;

  for (const z of mullionZs) {
    const isMain = z === 0 || Math.abs(z) === bayHalfZ;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(isMain ? 0.08 : 0.05, paneH, isMain ? 0.06 : 0.04),
      mullionMat
    );
    m.position.set(winX, paneCenterY, z);
    group.add(m);
  }

  // Horizontal transoms across both bays
  for (const transomY of [0.85, 1.72]) {
    const t = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.045, bayHalfZ * 2),
      mullionMat
    );
    t.position.set(winX, transomY, 0);
    group.add(t);
  }

  // Two large transparent glass bays
  const bayWidth = bayHalfZ - 0.03;
  for (const zSign of [-1, 1]) {
    const glassPane = new THREE.Mesh(
      new THREE.PlaneGeometry(bayWidth, paneH),
      glassMat
    );
    glassPane.position.set(winX, paneCenterY, zSign * (bayHalfZ / 2));
    glassPane.rotation.y = -Math.PI / 2;
    group.add(glassPane);
  }

  // 40%-lowered white roller blinds (y in [1.62, 2.65])
  const blindTop = 2.65;
  const blindBot = 1.62;
  const blindH = blindTop - blindBot;
  const blindY = (blindTop + blindBot) / 2;
  const blindX = winX - 0.07;

  const winBlindMat = new THREE.MeshStandardMaterial({
    map: textures.windowBlind,
    color: COLORS.blindWhite,
    transparent: true,
    opacity: 0.94,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const rollerMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8eb,
    roughness: 0.5,
  });

  for (const zSign of [-1, 1]) {
    const zCenter = zSign * (bayHalfZ / 2);
    const blindW = bayHalfZ - 0.06;

    const blind = new THREE.Mesh(
      new THREE.PlaneGeometry(blindW, blindH),
      winBlindMat
    );
    blind.position.set(blindX, blindY, zCenter);
    blind.rotation.y = -Math.PI / 2;
    group.add(blind);

    // Top roller tube
    const roller = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, blindW, 14),
      rollerMat
    );
    roller.rotation.x = Math.PI / 2;
    roller.position.set(blindX, blindTop - 0.01, zCenter);
    group.add(roller);

    // Bottom weight bar
    const weightBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.022, blindW),
      rollerMat
    );
    weightBar.position.set(blindX, blindBot, zCenter);
    group.add(weightBar);
  }
}

function buildEntranceWall(
  group,
  textures,
  wallMat,
  mullionMat,
  glassMat,
  chromeMat,
  floorMat,
  wallThick
) {
  const { door, plaque } = LAYOUT;
  const wallX = door.x;

  // Left wall segment (z in [-2.6, 0.05])
  const leftSegLen = door.zMin - -ROOM.halfD;
  const leftSeg = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, ROOM.height, leftSegLen),
    wallMat
  );
  leftSeg.position.set(
    wallX - wallThick / 2,
    ROOM.height / 2,
    -ROOM.halfD + leftSegLen / 2
  );
  leftSeg.receiveShadow = true;
  group.add(leftSeg);

  // Right wall segment (z in [1.05, 2.6])
  const rightSegLen = ROOM.halfD - door.zMax;
  const rightSeg = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, ROOM.height, rightSegLen),
    wallMat
  );
  rightSeg.position.set(
    wallX - wallThick / 2,
    ROOM.height / 2,
    door.zMax + rightSegLen / 2
  );
  rightSeg.receiveShadow = true;
  group.add(rightSeg);

  // Header above door (y in [2.18, 2.7])
  const headerH = ROOM.height - door.height;
  const headerSeg = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, headerH, door.width),
    wallMat
  );
  headerSeg.position.set(
    wallX - wallThick / 2,
    door.height + headerH / 2,
    door.zCenter
  );
  headerSeg.receiveShadow = true;
  group.add(headerSeg);

  // Baseboards on front wall segments
  addBaseboard(
    group,
    0.015,
    0.08,
    leftSegLen,
    wallX + 0.008,
    0.04,
    -ROOM.halfD + leftSegLen / 2,
    0
  );
  addBaseboard(
    group,
    0.015,
    0.08,
    rightSegLen,
    wallX + 0.008,
    0.04,
    door.zMax + rightSegLen / 2,
    0
  );

  // Recessed lit outside corridor (x in [-4.4, -3.7])
  const corrD = door.corridorDepth;
  const corrW = 2.2;
  const corrCenterX = wallX - corrD / 2;

  const corrFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(corrD, corrW),
    floorMat
  );
  corrFloor.rotation.x = -Math.PI / 2;
  corrFloor.position.set(corrCenterX, 0.001, door.zCenter);
  corrFloor.receiveShadow = true;
  group.add(corrFloor);

  const corrBack = new THREE.Mesh(
    new THREE.PlaneGeometry(corrW, ROOM.height),
    new THREE.MeshStandardMaterial({ color: 0xe6e4df, roughness: 0.85 })
  );
  corrBack.rotation.y = Math.PI / 2;
  corrBack.position.set(wallX - corrD, ROOM.height / 2, door.zCenter);
  group.add(corrBack);

  for (const side of [-1, 1]) {
    const corrSide = new THREE.Mesh(
      new THREE.PlaneGeometry(corrD, ROOM.height),
      wallMat
    );
    corrSide.rotation.y = side === -1 ? 0 : Math.PI;
    corrSide.position.set(
      corrCenterX,
      ROOM.height / 2,
      door.zCenter + side * (corrW / 2)
    );
    group.add(corrSide);
  }

  const corrCeiling = new THREE.Mesh(
    new THREE.PlaneGeometry(corrD, corrW),
    new THREE.MeshStandardMaterial({ color: COLORS.ceilingWhite, roughness: 0.8 })
  );
  corrCeiling.rotation.x = Math.PI / 2;
  corrCeiling.position.set(corrCenterX, ROOM.height, door.zCenter);
  group.add(corrCeiling);

  const corrLampPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.72),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe8c8,
      emissiveIntensity: 1.5,
    })
  );
  corrLampPanel.rotation.x = Math.PI / 2;
  corrLampPanel.position.set(corrCenterX, ROOM.height - 0.01, door.zCenter);
  group.add(corrLampPanel);

  // Glass entrance door group
  const doorGroup = new THREE.Group();
  doorGroup.name = 'doorGroup';
  doorGroup.position.set(wallX - 0.03, 0, door.zCenter);

  // Slim dark outer jambs & top frame
  const jambW = 0.04;
  const jambD = 0.08;
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(
      new THREE.BoxGeometry(jambD, door.height, jambW),
      mullionMat
    );
    jamb.position.set(0, door.height / 2, side * (door.width / 2 - jambW / 2));
    doorGroup.add(jamb);
  }
  const headFrame = new THREE.Mesh(
    new THREE.BoxGeometry(jambD, jambW, door.width),
    mullionMat
  );
  headFrame.position.set(0, door.height - jambW / 2, 0);
  doorGroup.add(headFrame);

  // Slim inner leaf frame (top/bottom rails + stiles)
  const leafW = door.width - jambW * 2;
  const leafH = door.height - jambW;
  const railT = 0.035;

  const topRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, railT, leafW),
    mullionMat
  );
  topRail.position.set(0, leafH - railT / 2, 0);
  doorGroup.add(topRail);

  const botRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.06, leafW),
    mullionMat
  );
  botRail.position.set(0, 0.03, 0);
  doorGroup.add(botRail);

  for (const side of [-1, 1]) {
    const stile = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, leafH, 0.028),
      mullionMat
    );
    stile.position.set(0, leafH / 2, side * (leafW / 2 - 0.014));
    doorGroup.add(stile);
  }

  // Transparent glass door pane
  const doorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(leafW - 0.04, leafH - 0.08),
    glassMat
  );
  doorGlass.rotation.y = Math.PI / 2;
  doorGlass.position.set(0, leafH / 2 + 0.01, 0);
  doorGroup.add(doorGlass);

  // Vertical pull handle (both sides)
  const handleZ = leafW / 2 - 0.08;
  for (const xSide of [-1, 1]) {
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.48, 12),
      chromeMat
    );
    bar.position.set(xSide * 0.045, 1.08, handleZ);
    doorGroup.add(bar);

    for (const yOff of [-0.18, 0.18]) {
      const standoff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.045, 10),
        chromeMat
      );
      standoff.rotation.z = Math.PI / 2;
      standoff.position.set(xSide * 0.024, 1.08 + yOff, handleZ);
      doorGroup.add(standoff);
    }
  }

  group.add(doorGroup);

  // Charcoal "MEETING ROOM" plaque beside the door (rotation.y = Math.PI/2, right-reading)
  const plaqueBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, plaque.height, plaque.width),
    new THREE.MeshStandardMaterial({
      color: COLORS.plaqueCharcoal,
      roughness: 0.45,
      metalness: 0.2,
    })
  );
  plaqueBack.position.set(plaque.x - 0.012, plaque.y, plaque.z);
  group.add(plaqueBack);

  const plaqueMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(plaque.width, plaque.height),
    new THREE.MeshStandardMaterial({
      map: textures.plaque,
      roughness: 0.4,
      metalness: 0.1,
    })
  );
  plaqueMesh.position.set(plaque.x - 0.004, plaque.y, plaque.z);
  plaqueMesh.rotation.y = Math.PI / 2;
  plaqueMesh.name = 'plaqueMesh';
  group.add(plaqueMesh);

  return { doorGroup, plaqueMesh };
}

function buildCeiling(ceilingGroup, textures, mullionMat) {
  // Acoustic ceiling tiles with black grid texture
  const ceilingPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM.width, ROOM.depth),
    new THREE.MeshStandardMaterial({
      map: textures.ceiling,
      color: COLORS.ceilingWhite,
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  ceilingPlane.rotation.x = Math.PI / 2;
  ceilingPlane.position.set(0, ROOM.height, 0);
  ceilingGroup.add(ceilingPlane);

  // Subtle 3D black T-grid bars at y = 2.696
  const gridMat = new THREE.MeshStandardMaterial({
    color: COLORS.ceilingGrid,
    roughness: 0.5,
    metalness: 0.25,
  });
  for (let x = -3.6; x <= 3.61; x += 0.6) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.008, ROOM.depth),
      gridMat
    );
    bar.position.set(x, ROOM.height - 0.004, 0);
    ceilingGroup.add(bar);
  }
  for (let z = -2.4; z <= 2.41; z += 0.6) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(ROOM.width, 0.008, 0.018),
      gridMat
    );
    bar.position.set(0, ROOM.height - 0.004, z);
    ceilingGroup.add(bar);
  }

  // 4 square AC cassettes
  const cassetteBodyMat = new THREE.MeshStandardMaterial({
    color: 0xeef0f2,
    roughness: 0.45,
    metalness: 0.05,
  });
  const cassetteLouverMat = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    roughness: 0.55,
  });
  const cassettePositions = [
    [-1.8, -1.2],
    [1.5, -1.2],
    [-1.5, 1.2],
    [1.5, 1.2],
  ];
  for (const [cx, cz] of cassettePositions) {
    const cas = new THREE.Group();
    cas.position.set(cx, ROOM.height - 0.015, cz);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.025, 0.56),
      cassetteBodyMat
    );
    cas.add(frame);

    const inner = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.028, 0.38),
      cassetteLouverMat
    );
    cas.add(inner);

    const centerCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.031, 0.24),
      cassetteBodyMat
    );
    cas.add(centerCap);

    ceilingGroup.add(cas);
  }

  // Recessed circular downlights
  const downlightPositions = [
    [-2.7, -1.5],
    [-2.7, 1.5],
    [-0.3, -1.8],
    [-0.3, 1.5],
    [2.4, -1.5],
    [2.4, 1.5],
  ];
  const downlightTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2a2e33,
    roughness: 0.4,
    metalness: 0.4,
  });
  const downlightBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    emissive: 0xffe2b5,
    emissiveIntensity: 1.6,
  });
  for (const [dx, dz] of downlightPositions) {
    const trim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.016, 20),
      downlightTrimMat
    );
    trim.position.set(dx, ROOM.height - 0.008, dz);
    ceilingGroup.add(trim);

    const bulb = new THREE.Mesh(
      new THREE.CircleGeometry(0.065, 20),
      downlightBulbMat
    );
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(dx, ROOM.height - 0.017, dz);
    ceilingGroup.add(bulb);
  }

  // 3 black pendant lamps with glowing warm bulbs above the conference table
  const pendantXs = [-0.75, 0.3, 1.35];
  const pendantZ = -1.0;
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ec,
    emissive: 0xffdfad,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  for (const px of pendantXs) {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pendantZ);

    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16),
      mullionMat
    );
    canopy.position.y = ROOM.height - 0.01;
    pGroup.add(canopy);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.56, 8),
      mullionMat
    );
    cord.position.y = 2.41;
    pGroup.add(cord);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.052, 0.06, 18),
      mullionMat
    );
    cap.position.y = 2.11;
    pGroup.add(cap);

    const diffuser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.16, 20),
      bulbMat
    );
    diffuser.position.y = 2.0;
    pGroup.add(diffuser);

    ceilingGroup.add(pGroup);
  }

  // Black ceiling track spotlight bar near window wall (x = +3.15)
  const trackGroup = new THREE.Group();
  trackGroup.position.set(3.15, ROOM.height - 0.03, 0);

  const trackBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.035, 2.8),
    mullionMat
  );
  trackGroup.add(trackBar);

  for (const sz of [-1.05, -0.35, 0.35, 1.05]) {
    const spot = new THREE.Group();
    spot.position.set(0, -0.05, sz);
    spot.rotation.z = 0.42;

    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.11, 14),
      mullionMat
    );
    spot.add(can);

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.028, 14),
      bulbMat
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -0.056;
    spot.add(lens);

    trackGroup.add(spot);
  }

  ceilingGroup.add(trackGroup);
}

function buildLights(group) {
  const hemisphereLight = new THREE.HemisphereLight(0xfff2e0, 0xb8c0cc, 0.9);
  hemisphereLight.position.set(0, ROOM.height, 0);
  group.add(hemisphereLight);

  const ambientLight = new THREE.AmbientLight(0xfff5ea, 0.38);
  group.add(ambientLight);

  // Warm interior key light
  const keyLight = new THREE.DirectionalLight(COLORS.warmLight, 1.35);
  keyLight.position.set(-1.5, 2.55, 0.85);
  keyLight.target.position.set(0.2, 0.8, -1.0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.camera.left = -4.5;
  keyLight.shadow.camera.right = 4.5;
  keyLight.shadow.camera.top = 3.5;
  keyLight.shadow.camera.bottom = -3.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  group.add(keyLight);
  group.add(keyLight.target);

  // Cool dusk window directional light
  const windowLight = new THREE.DirectionalLight(0x88addf, 0.85);
  windowLight.position.set(4.8, 1.9, 0.2);
  windowLight.target.position.set(0, 0.8, -0.5);
  group.add(windowLight);
  group.add(windowLight.target);

  // 3 warm pendant point lights above the conference table
  const pendantLights = [-0.75, 0.3, 1.35].map((px) => {
    const pt = new THREE.PointLight(0xffe0b5, 1.45, 5.8, 1.6);
    pt.position.set(px, 1.86, -1.0);
    group.add(pt);
    return pt;
  });

  // Gentle front fill so seated faces (main man + 3 colleagues) are cleanly readable
  const frontFillLight = new THREE.PointLight(0xfff0dc, 0.85, 6.0, 1.4);
  frontFillLight.position.set(-2.1, 1.72, 0.45);
  group.add(frontFillLight);

  // Corridor light outside the glass entrance door
  const corridorLight = new THREE.PointLight(0xffe8cc, 1.15, 3.6, 1.5);
  corridorLight.position.set(-4.05, 2.45, LAYOUT.door.zCenter);
  group.add(corridorLight);

  return {
    hemisphereLight,
    ambientLight,
    keyLight,
    windowLight,
    pendantLights,
    frontFillLight,
    corridorLight,
  };
}
