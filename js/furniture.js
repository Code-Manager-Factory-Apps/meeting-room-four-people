import * as THREE from 'three';
import { COLORS, LAYOUT } from './constants.js';

/**
 * Create a rounded-rectangle ExtrudeGeometry lying in the XZ plane,
 * centered at (0, 0, 0) with top at y = height / 2 and bottom at y = -height / 2.
 */
function createRoundedBox(width, height, depth, radius = 0.03) {
  const w = width - radius * 2;
  const d = depth - radius * 2;
  const shape = new THREE.Shape();
  const x0 = -w / 2;
  const y0 = -d / 2;

  shape.moveTo(x0, y0 - radius);
  shape.lineTo(x0 + w, y0 - radius);
  shape.quadraticCurveTo(x0 + w + radius, y0 - radius, x0 + w + radius, y0);
  shape.lineTo(x0 + w + radius, y0 + d);
  shape.quadraticCurveTo(x0 + w + radius, y0 + d + radius, x0 + w, y0 + d + radius);
  shape.lineTo(x0, y0 + d + radius);
  shape.quadraticCurveTo(x0 - radius, y0 + d + radius, x0 - radius, y0 + d);
  shape.lineTo(x0 - radius, y0);
  shape.quadraticCurveTo(x0 - radius, y0 - radius, x0, y0 - radius);

  const bevel = Math.min(0.004, height * 0.25);
  const coreHeight = Math.max(0.001, height - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: coreHeight,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -coreHeight / 2, 0);
  return geo;
}

function makeTube(points, radius, material, tubularSegments = 20, radialSegments = 8) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildConferenceTable(textures) {
  const spec = LAYOUT.table;
  const group = new THREE.Group();
  group.name = 'ConferenceTable';
  group.position.set(spec.x, spec.y, spec.z);

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures?.oakLight || textures?.woodLight || null,
    color: textures?.oakLight ? 0xffffff : COLORS.oakLight,
    roughness: 0.42,
    metalness: 0.04,
  });

  const steelWhiteMat = new THREE.MeshStandardMaterial({
    color: COLORS.tableLegWhite,
    roughness: 0.34,
    metalness: 0.28,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: COLORS.chairBlack,
    roughness: 0.5,
    metalness: 0.4,
  });

  // Tabletop: top surface at exact y = spec.topY (0.75), thickness = 0.05 -> center at 0.725
  const topThickness = spec.thickness;
  const topGeo = createRoundedBox(spec.length, topThickness, spec.depth, 0.045);
  const topMesh = new THREE.Mesh(topGeo, oakMat);
  topMesh.position.y = spec.topY - topThickness / 2;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  // Flush cable grommets on tabletop
  const grommetGeo = new THREE.BoxGeometry(0.18, 0.004, 0.08);
  [-0.65, 0.65].forEach((gx) => {
    const grommet = new THREE.Mesh(grommetGeo, darkTrimMat);
    grommet.position.set(gx, spec.topY + 0.001, 0);
    grommet.receiveShadow = true;
    group.add(grommet);
  });

  // Under-table steel apron frame (y = 0.665..0.70)
  const apronHeight = 0.036;
  const apronY = spec.apronY - apronHeight / 2;
  const railLength = spec.length - 0.32;
  const railGeo = new THREE.BoxGeometry(railLength, apronHeight, 0.035);
  [-0.36, 0.36].forEach((rz) => {
    const rail = new THREE.Mesh(railGeo, steelWhiteMat);
    rail.position.set(0, apronY, rz);
    rail.castShadow = true;
    group.add(rail);
  });

  // Central cable tray under apron
  const trayGeo = new THREE.BoxGeometry(railLength * 0.85, 0.025, 0.14);
  const tray = new THREE.Mesh(trayGeo, steelWhiteMat);
  tray.position.set(0, spec.apronY - 0.055, 0);
  group.add(tray);

  // White steel U-frame legs at each end (leaving full legroom for all 6 chairs)
  const legPositionsX = [-spec.length / 2 + 0.18, spec.length / 2 - 0.18];
  const legZSpan = spec.depth - 0.22;
  const legHeight = spec.apronY - 0.012;
  const legPostGeo = new THREE.BoxGeometry(0.05, legHeight, 0.05);
  const legCrossGeo = new THREE.BoxGeometry(0.05, 0.045, legZSpan);
  const footGeo = new THREE.CylinderGeometry(0.022, 0.025, 0.014, 12);

  legPositionsX.forEach((lx) => {
    [-legZSpan / 2, legZSpan / 2].forEach((lz) => {
      const post = new THREE.Mesh(legPostGeo, steelWhiteMat);
      post.position.set(lx, legHeight / 2 + 0.012, lz);
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      const foot = new THREE.Mesh(footGeo, darkTrimMat);
      foot.position.set(lx, 0.007, lz);
      group.add(foot);
    });

    // Bottom horizontal stretcher & top cross-beam
    const topCross = new THREE.Mesh(legCrossGeo, steelWhiteMat);
    topCross.position.set(lx, spec.apronY - 0.022, 0);
    topCross.castShadow = true;
    group.add(topCross);

    const lowCross = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, legZSpan), steelWhiteMat);
    lowCross.position.set(lx, 0.12, 0);
    lowCross.castShadow = true;
    group.add(lowCross);
  });

  return group;
}

function buildCantileverChair(x, z, facingYaw) {
  const group = new THREE.Group();
  group.name = 'CantileverChair';
  group.position.set(x, 0, z);
  group.rotation.y = facingYaw;

  const seatY = LAYOUT.chairSeatY; // 0.46m

  const frameMat = new THREE.MeshStandardMaterial({
    color: COLORS.chairBlack,
    roughness: 0.35,
    metalness: 0.65,
  });

  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x202429,
    roughness: 0.78,
    metalness: 0.05,
  });

  const meshBackMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e22,
    roughness: 0.85,
    metalness: 0.08,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  // Cantilever sled steel runners (left & right)
  const r = 0.014;
  [-0.23, 0.23].forEach((sx) => {
    const sledPts = [
      new THREE.Vector3(sx, 0.015, -0.25),
      new THREE.Vector3(sx, 0.015, 0.18),
      new THREE.Vector3(sx, 0.06, 0.24),
      new THREE.Vector3(sx, 0.35, 0.22),
      new THREE.Vector3(sx, seatY - 0.04, 0.17),
      new THREE.Vector3(sx, seatY - 0.04, -0.21),
    ];
    group.add(makeTube(sledPts, r, frameMat, 28, 8));
  });

  // Rear floor crossbar connecting the two sleds
  const rearBar = makeTube(
    [new THREE.Vector3(-0.23, 0.015, -0.24), new THREE.Vector3(0.23, 0.015, -0.24)],
    0.013,
    frameMat,
    8,
    8,
  );
  group.add(rearBar);

  // Under-seat crossbars
  [-0.14, 0.12].forEach((cz) => {
    group.add(
      makeTube(
        [new THREE.Vector3(-0.23, seatY - 0.04, cz), new THREE.Vector3(0.23, seatY - 0.04, cz)],
        0.012,
        frameMat,
        8,
        8,
      ),
    );
  });

  // Seat cushion: top at exact y = seatY (0.46)
  const cushionThickness = 0.05;
  const seatGeo = createRoundedBox(0.48, cushionThickness, 0.45, 0.04);
  const seatMesh = new THREE.Mesh(seatGeo, cushionMat);
  seatMesh.position.set(0, seatY - cushionThickness / 2, 0.01);
  seatMesh.castShadow = true;
  seatMesh.receiveShadow = true;
  group.add(seatMesh);

  // Armrests (fitting cleanly under 0.70m table apron)
  [-0.255, 0.255].forEach((ax) => {
    const armPts = [
      new THREE.Vector3(ax * 0.9, seatY - 0.04, -0.02),
      new THREE.Vector3(ax, seatY + 0.03, -0.02),
      new THREE.Vector3(ax, 0.64, -0.04),
      new THREE.Vector3(ax, 0.64, 0.15),
    ];
    group.add(makeTube(armPts, 0.013, frameMat, 18, 8));

    const padGeo = createRoundedBox(0.048, 0.018, 0.21, 0.012);
    const pad = new THREE.Mesh(padGeo, cushionMat);
    pad.position.set(ax, 0.652, 0.055);
    pad.castShadow = true;
    group.add(pad);
  });

  // Backrest assembly (reclined ~7 deg)
  const backGroup = new THREE.Group();
  backGroup.position.set(0, seatY - 0.02, -0.21);
  backGroup.rotation.x = -0.12;

  const backLoopPts = [
    new THREE.Vector3(-0.20, 0.02, 0),
    new THREE.Vector3(-0.22, 0.26, -0.015),
    new THREE.Vector3(-0.20, 0.50, 0),
    new THREE.Vector3(0, 0.53, 0.01),
    new THREE.Vector3(0.20, 0.50, 0),
    new THREE.Vector3(0.22, 0.26, -0.015),
    new THREE.Vector3(0.20, 0.02, 0),
  ];
  backGroup.add(makeTube(backLoopPts, 0.015, frameMat, 32, 8));

  // Mesh panel inside backrest
  const meshGeo = new THREE.PlaneGeometry(0.40, 0.46, 6, 8);
  const posAttr = meshGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i += 1) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    // Gentle ergonomic lumbar curve
    const curveZ = -0.018 * Math.cos((px / 0.22) * (Math.PI / 2)) + 0.012 * Math.sin((py / 0.23) * Math.PI);
    posAttr.setZ(i, curveZ);
  }
  meshGeo.computeVertexNormals();
  const meshPanel = new THREE.Mesh(meshGeo, meshBackMat);
  meshPanel.position.set(0, 0.27, 0);
  meshPanel.castShadow = true;
  backGroup.add(meshPanel);

  // Subtle lumbar bar
  const lumbar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.032, 0.014), frameMat);
  lumbar.position.set(0, 0.16, -0.012);
  backGroup.add(lumbar);

  group.add(backGroup);
  group.userData = { seatY, x, z };
  return group;
}

function buildLaptop(spec, screenTex, isRosePink = true) {
  const group = new THREE.Group();
  group.name = isRosePink ? 'RosePinkLaptop' : 'ColleagueUltrabook';
  group.position.set(spec.x, spec.y, spec.z);
  group.rotation.y = spec.yaw;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: isRosePink ? COLORS.laptopRosePink : 0xc8cdd4,
    roughness: 0.26,
    metalness: 0.72,
  });

  const kbMat = new THREE.MeshStandardMaterial({
    color: COLORS.laptopKeyboard,
    roughness: 0.75,
    metalness: 0.1,
  });

  const trackpadMat = new THREE.MeshStandardMaterial({
    color: isRosePink ? 0xd992a5 : 0xb5bbc2,
    roughness: 0.32,
    metalness: 0.45,
  });

  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x15171a,
    roughness: 0.4,
    metalness: 0.2,
  });

  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex || null,
    emissiveMap: screenTex || null,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.65,
    roughness: 0.16,
    metalness: 0.05,
  });

  const baseW = 0.32;
  const baseD = 0.22;
  const baseH = 0.011;

  // Base deck sitting flush on tabletop (local y = 0..0.011)
  const baseGeo = createRoundedBox(baseW, baseH, baseD, 0.01);
  const baseMesh = new THREE.Mesh(baseGeo, bodyMat);
  baseMesh.position.y = baseH / 2;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Keyboard well (local -Z is hinge, +Z is front wrist-rest)
  const kbWell = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.002, 0.105), kbMat);
  kbWell.position.set(0, baseH + 0.0005, -0.028);
  group.add(kbWell);

  // Key rows for crisp close-up detail
  const rowGeo = new THREE.BoxGeometry(0.265, 0.0025, 0.014);
  for (let r = 0; r < 5; r += 1) {
    const row = new THREE.Mesh(rowGeo, kbMat);
    row.position.set(0, baseH + 0.002, -0.066 + r * 0.019);
    group.add(row);
  }

  // Trackpad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.0018, 0.064), trackpadMat);
  pad.position.set(0, baseH + 0.0008, 0.064);
  group.add(pad);

  // Hinged display lid (at local z = -baseD / 2, facing +Z)
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, baseH, -baseD / 2 + 0.006);
  lidGroup.rotation.x = -0.32; // tilted back ~18 deg from vertical (~108 deg open)

  const lidH = 0.21;
  const lidT = 0.006;
  const lidGeo = new THREE.BoxGeometry(baseW, lidH, lidT);
  const lidBack = new THREE.Mesh(lidGeo, bodyMat);
  lidBack.position.set(0, lidH / 2, 0);
  lidBack.castShadow = true;
  lidGroup.add(lidBack);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(baseW - 0.008, lidH - 0.008, 0.002), bezelMat);
  bezel.position.set(0, lidH / 2, lidT / 2 + 0.0008);
  lidGroup.add(bezel);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(baseW - 0.022, lidH - 0.024), screenMat);
  screen.position.set(0, lidH / 2 + 0.002, lidT / 2 + 0.0022);
  lidGroup.add(screen);

  // Small webcam dot on top bezel
  const camDot = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 8), new THREE.MeshBasicMaterial({ color: 0x3b4252 }));
  camDot.position.set(0, lidH - 0.006, lidT / 2 + 0.0024);
  lidGroup.add(camDot);

  group.add(lidGroup);
  return group;
}

function buildTableProps(textures) {
  const props = new THREE.Group();
  props.name = 'TableProps';
  const topY = LAYOUT.table.topY; // 0.75

  // 1. Tissue box
  const tissueGroup = new THREE.Group();
  tissueGroup.position.set(-0.22, topY, -0.94);
  tissueGroup.rotation.y = 0.15;
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.55 });
  const tissueBox = new THREE.Mesh(createRoundedBox(0.22, 0.082, 0.115, 0.012), boxMat);
  tissueBox.position.y = 0.041;
  tissueBox.castShadow = true;
  tissueBox.receiveShadow = true;
  tissueGroup.add(tissueBox);

  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.004, 0.028),
    new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.8 }),
  );
  slot.position.y = 0.082;
  tissueGroup.add(slot);

  const tissueMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  const tissuePeak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.055, 5), tissueMat);
  tissuePeak.scale.set(1.3, 1, 0.55);
  tissuePeak.position.set(0, 0.105, 0);
  tissuePeak.rotation.z = 0.15;
  tissueGroup.add(tissuePeak);
  props.add(tissueGroup);

  // 2. Insulated water bottle
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(-0.46, topY, -1.16);
  const bottleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.19, 18),
    new THREE.MeshStandardMaterial({ color: 0x2e5866, roughness: 0.32, metalness: 0.55 }),
  );
  bottleBody.position.y = 0.095;
  bottleBody.castShadow = true;
  bottleGroup.add(bottleBody);

  const bottleShoulder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.036, 0.03, 18),
    new THREE.MeshStandardMaterial({ color: 0x2e5866, roughness: 0.32, metalness: 0.55 }),
  );
  bottleShoulder.position.y = 0.205;
  bottleGroup.add(bottleShoulder);

  const bottleCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.026, 16),
    new THREE.MeshStandardMaterial({ color: COLORS.chrome, roughness: 0.25, metalness: 0.85 }),
  );
  bottleCap.position.y = 0.232;
  bottleCap.castShadow = true;
  bottleGroup.add(bottleCap);
  props.add(bottleGroup);

  // 3. Power strip & charging cables
  const stripGroup = new THREE.Group();
  stripGroup.position.set(-0.34, topY, -1.04);
  stripGroup.rotation.y = -0.22;
  const stripBody = new THREE.Mesh(
    createRoundedBox(0.24, 0.032, 0.056, 0.006),
    new THREE.MeshStandardMaterial({ color: 0xeaecef, roughness: 0.45 }),
  );
  stripBody.position.y = 0.016;
  stripBody.castShadow = true;
  stripGroup.add(stripBody);

  const socketMat = new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.7 });
  [-0.06, 0, 0.06].forEach((sx) => {
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.004, 12), socketMat);
    sock.position.set(sx, 0.033, 0);
    stripGroup.add(sock);
  });

  const switchLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.005, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xff5a4f, emissive: 0xff3b30, emissiveIntensity: 0.8 }),
  );
  switchLed.position.set(-0.098, 0.033, 0);
  stripGroup.add(switchLed);
  props.add(stripGroup);

  const cableMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.65 });
  const whiteCableMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55 });

  // Cable from power strip to left pink laptop
  props.add(
    makeTube(
      [
        new THREE.Vector3(-0.38, topY + 0.006, -1.04),
        new THREE.Vector3(-0.62, topY + 0.004, -1.10),
        new THREE.Vector3(-0.92, topY + 0.004, -1.15),
        new THREE.Vector3(-1.02, topY + 0.006, -1.24),
      ],
      0.0035,
      whiteCableMat,
      20,
      6,
    ),
  );

  // Cable from power strip to right pink laptop
  props.add(
    makeTube(
      [
        new THREE.Vector3(-0.32, topY + 0.006, -1.02),
        new THREE.Vector3(-0.48, topY + 0.004, -1.18),
        new THREE.Vector3(-0.56, topY + 0.006, -1.26),
      ],
      0.0035,
      cableMat,
      16,
      6,
    ),
  );

  // 4. Notebooks & pens
  const notebookSpecs = [
    { x: -1.30, z: -1.30, yaw: 0.25, color: 0x263238 },
    { x: -0.52, z: -0.62, yaw: -0.18, color: 0x3b4d63 },
    { x: 0.85, z: -0.64, yaw: 0.14, color: 0x6b3a42 },
    { x: 1.46, z: -0.62, yaw: -0.10, color: 0x2a2d32 },
  ];
  const penMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.3, metalness: 0.6 });
  const clipMat = new THREE.MeshStandardMaterial({ color: COLORS.chrome, roughness: 0.2, metalness: 0.85 });

  notebookSpecs.forEach((nb) => {
    const nbGroup = new THREE.Group();
    nbGroup.position.set(nb.x, topY, nb.z);
    nbGroup.rotation.y = nb.yaw;

    const cover = new THREE.Mesh(
      createRoundedBox(0.16, 0.014, 0.22, 0.008),
      new THREE.MeshStandardMaterial({ color: nb.color, roughness: 0.72 }),
    );
    cover.position.y = 0.007;
    cover.castShadow = true;
    cover.receiveShadow = true;
    nbGroup.add(cover);

    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.010, 0.21),
      new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.85 }),
    );
    pages.position.set(0.003, 0.007, 0);
    nbGroup.add(pages);

    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.135, 8), penMat);
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.35;
    pen.position.set(0.105, 0.0045, 0.02);
    pen.castShadow = true;
    nbGroup.add(pen);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.015, 8), clipMat);
    tip.rotation.z = -Math.PI / 2;
    tip.rotation.y = 0.35;
    tip.position.set(0.172, 0.0045, -0.004);
    nbGroup.add(tip);

    props.add(nbGroup);
  });

  // 5. Ceramic coffee mugs
  const mugSpecs = [
    { x: -1.26, z: -1.04, color: 0xf3f4f6 },
    { x: -0.22, z: -0.62, color: 0x4b5563 },
    { x: 1.22, z: -0.68, color: 0xd6cfc7 },
  ];
  const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x2c1b12, roughness: 0.2 });

  mugSpecs.forEach((m) => {
    const mugGroup = new THREE.Group();
    mugGroup.position.set(m.x, topY, m.z);
    const mugMat = new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.35 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.092, 16), mugMat);
    body.position.y = 0.046;
    body.castShadow = true;
    mugGroup.add(body);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 8, 14, Math.PI), mugMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.036, 0.048, 0);
    mugGroup.add(handle);

    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.034, 14), coffeeMat);
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.088;
    mugGroup.add(coffee);

    props.add(mugGroup);
  });

  // 6. Colleague ultrabook facing Colleague 2 at (0.45, -0.20)
  const colleagueLaptop = buildLaptop(
    { x: 0.45, y: topY, z: -0.65, yaw: 0.08 },
    textures?.laptopScreenAlt || textures?.laptopScreen,
    false,
  );
  props.add(colleagueLaptop);

  return props;
}

function buildRoundTable(textures) {
  const spec = LAYOUT.roundTable;
  const group = new THREE.Group();
  group.name = 'RoundHighTable';
  group.position.set(spec.x, spec.y, spec.z);

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures?.oakWarm || textures?.woodWarm || null,
    color: textures?.oakWarm ? 0xffffff : COLORS.oakWarm,
    roughness: 0.44,
    metalness: 0.04,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: COLORS.tableLegWhite,
    roughness: 0.35,
    metalness: 0.28,
  });

  const topThickness = 0.038;
  const topMesh = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius, topThickness, 36), oakMat);
  topMesh.position.y = spec.topY - topThickness / 2;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  // Sleek central pedestal & 4-star base
  const colHeight = spec.topY - topThickness - 0.025;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, colHeight, 20), metalMat);
  column.position.y = 0.025 + colHeight / 2;
  column.castShadow = true;
  group.add(column);

  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.022, 28), metalMat);
  baseDisc.position.y = 0.011;
  baseDisc.receiveShadow = true;
  group.add(baseDisc);

  return group;
}

function buildShellChair(x, z, facingYaw, textures) {
  const group = new THREE.Group();
  group.name = 'ShellChair';
  group.position.set(x, 0, z);
  group.rotation.y = facingYaw;

  const shellMat = new THREE.MeshStandardMaterial({
    color: COLORS.shellChairGrey,
    roughness: 0.42,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const legWoodMat = new THREE.MeshStandardMaterial({
    map: textures?.oakLight || textures?.woodLight || null,
    color: textures?.oakLight ? 0xffffff : COLORS.oakLight,
    roughness: 0.48,
  });

  const wireMat = new THREE.MeshStandardMaterial({
    color: COLORS.chairBlack,
    roughness: 0.4,
    metalness: 0.7,
  });

  const seatY = 0.45;
  const seatMesh = new THREE.Mesh(createRoundedBox(0.44, 0.024, 0.42, 0.08), shellMat);
  seatMesh.position.set(0, seatY, 0.01);
  seatMesh.castShadow = true;
  seatMesh.receiveShadow = true;
  group.add(seatMesh);

  // Curved wrap-around shell backrest
  const backGeo = new THREE.CylinderGeometry(0.22, 0.20, 0.35, 18, 1, true, Math.PI * 0.65, Math.PI * 0.7);
  const backMesh = new THREE.Mesh(backGeo, shellMat);
  backMesh.position.set(0, seatY + 0.175, -0.02);
  backMesh.castShadow = true;
  group.add(backMesh);

  // 4 splayed oak dowel legs
  const topOffsets = [
    [-0.14, -0.13],
    [0.14, -0.13],
    [-0.14, 0.13],
    [0.14, 0.13],
  ];
  const botOffsets = [
    [-0.21, -0.20],
    [0.21, -0.20],
    [-0.21, 0.20],
    [0.21, 0.20],
  ];

  topOffsets.forEach((topPt, i) => {
    const botPt = botOffsets[i];
    group.add(
      makeTube(
        [new THREE.Vector3(botPt[0], 0.008, botPt[1]), new THREE.Vector3(topPt[0], seatY - 0.01, topPt[1])],
        0.013,
        legWoodMat,
        6,
        8,
      ),
    );
  });

  // Eiffel cross-wire struts
  for (let i = 0; i < 4; i += 1) {
    const a = botOffsets[i];
    const b = topOffsets[(i + 1) % 4];
    group.add(
      makeTube(
        [new THREE.Vector3(a[0] * 0.85, 0.15, a[1] * 0.85), new THREE.Vector3(b[0] * 0.85, 0.36, b[1] * 0.85)],
        0.004,
        wireMat,
        6,
        6,
      ),
    );
  }

  return group;
}

function buildSideTable(textures) {
  const spec = LAYOUT.sideTable;
  const group = new THREE.Group();
  group.name = 'SideTable';
  group.position.set(spec.x, spec.y, spec.z);

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures?.oakWarm || textures?.woodWarm || null,
    color: textures?.oakWarm ? 0xffffff : COLORS.oakWarm,
    roughness: 0.44,
  });

  const frameMat = new THREE.MeshStandardMaterial({
    color: COLORS.mullionBlack,
    roughness: 0.4,
    metalness: 0.5,
  });

  const topThickness = 0.028;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius, spec.radius, topThickness, 28), oakMat);
  top.position.y = spec.topY - topThickness / 2;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const colH = spec.topY - topThickness - 0.015;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, colH, 14), frameMat);
  col.position.y = 0.015 + colH / 2;
  col.castShadow = true;
  group.add(col);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.015, 22), frameMat);
  base.position.y = 0.0075;
  group.add(base);

  return group;
}

function buildPlant(spec, index) {
  const group = new THREE.Group();
  group.name = `PottedPlant_${spec.kind}`;
  group.position.set(spec.x, spec.y, spec.z);
  group.scale.setScalar(spec.scale);

  const potMat = new THREE.MeshStandardMaterial({
    color: index === 1 ? 0x4b4845 : COLORS.potTerracotta,
    roughness: 0.72,
  });

  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x2b2119,
    roughness: 0.95,
  });

  const leafMats = [
    new THREE.MeshStandardMaterial({ color: COLORS.foliageGreen, roughness: 0.52, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: COLORS.foliageLight, roughness: 0.48, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x35683f, roughness: 0.55, side: THREE.DoubleSide }),
  ];

  // Planter pot
  const potH = 0.42;
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, potH, 20), potMat);
  pot.position.y = potH / 2;
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 22), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = potH - 0.008;
  group.add(rim);

  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.175, 18), soilMat);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = potH - 0.03;
  group.add(soil);

  // Leaf shape geometry
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.09, 0.14, 0, 0.34);
  leafShape.quadraticCurveTo(-0.09, 0.14, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 8);

  const stemCount = 11;
  for (let i = 0; i < stemCount; i += 1) {
    const angle = (i / stemCount) * Math.PI * 2 + (index * 0.7);
    const tier = i % 3;
    const height = 0.38 + tier * 0.16;
    const reach = 0.16 + (2 - tier) * 0.10;

    const tipX = Math.cos(angle) * reach;
    const tipZ = Math.sin(angle) * reach;
    const tipY = potH + height;

    const stem = makeTube(
      [
        new THREE.Vector3(Math.cos(angle) * 0.03, potH - 0.04, Math.sin(angle) * 0.03),
        new THREE.Vector3(tipX * 0.55, potH + height * 0.55, tipZ * 0.55),
        new THREE.Vector3(tipX, tipY, tipZ),
      ],
      0.009,
      leafMats[0],
      10,
      6,
    );
    group.add(stem);

    const leaf = new THREE.Mesh(leafGeo, leafMats[i % leafMats.length]);
    leaf.position.set(tipX, tipY, tipZ);
    leaf.rotation.y = -angle + Math.PI / 2;
    leaf.rotation.x = 0.55 + tier * 0.18;
    const leafScale = 0.85 + (i % 4) * 0.12;
    leaf.scale.setScalar(leafScale);
    leaf.castShadow = true;
    group.add(leaf);
  }

  return group;
}

/**
 * Build all room furniture, laptops, desk props, round table + shell chairs, and plants.
 * @param {object} textures - Procedural CanvasTextures from createTextures()
 * @returns {{ group: THREE.Group, laptops: THREE.Group[], chairs: THREE.Group[] }}
 */
export function createFurniture(textures) {
  const group = new THREE.Group();
  group.name = 'FurnitureGroup';

  // 1. Long oak conference table
  group.add(buildConferenceTable(textures));

  // 2. Six black cantilever chairs (3 on left-wall side facing +Z, 3 on opposite side facing -Z)
  const chairs = [];
  LAYOUT.leftSeatsX.forEach((sx) => {
    const chair = buildCantileverChair(sx, LAYOUT.leftSeatsZ, 0);
    chairs.push(chair);
    group.add(chair);
  });
  LAYOUT.rightSeatsX.forEach((sx) => {
    const chair = buildCantileverChair(sx, LAYOUT.rightSeatsZ, Math.PI);
    chairs.push(chair);
    group.add(chair);
  });

  // 3. Two rose-pink metallic open laptops facing the Main Man (-Z)
  const laptops = LAYOUT.laptops.map((spec, idx) => {
    const screenTex = idx === 0 ? textures?.laptopScreen : (textures?.laptopScreenAlt || textures?.laptopScreen);
    // Built with screen facing local +Z; rotate by Math.PI - spec.yaw so screens face -Z and angle toward (-0.95, -1.80)
    const orientedSpec = { ...spec, yaw: Math.PI - spec.yaw };
    const laptop = buildLaptop(orientedSpec, screenTex, true);
    group.add(laptop);
    return laptop;
  });

  // 4. Table props (tissue box, water bottle, power strip, cables, notebooks, pens, mugs, colleague ultrabook)
  group.add(buildTableProps(textures));

  // 5. Round wooden high table + 3 grey/white Eames-style shell chairs + small side table
  group.add(buildRoundTable(textures));

  const rt = LAYOUT.roundTable;
  const shellAngles = [0.4, 2.1, 4.0];
  shellAngles.forEach((ang) => {
    const dist = 0.86;
    const cx = rt.x + Math.cos(ang) * dist;
    const cz = rt.z + Math.sin(ang) * dist;
    const facingInward = Math.atan2(rt.x - cx, rt.z - cz);
    group.add(buildShellChair(cx, cz, facingInward, textures));
  });

  group.add(buildSideTable(textures));

  // 6. Potted leafy plants
  LAYOUT.plants.forEach((plantSpec, idx) => {
    group.add(buildPlant(plantSpec, idx));
  });

  return { group, laptops, chairs };
}
