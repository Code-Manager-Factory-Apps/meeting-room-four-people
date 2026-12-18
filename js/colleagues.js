import * as THREE from 'three';
import { LAYOUT } from './constants.js';

const SHARED_SPHERE = new THREE.SphereGeometry(1, 24, 18);
const SHARED_CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 18);

/**
 * Create a tapered limb segment oriented along +Y from origin to length.
 */
function createLimb(radiusTop, radiusBottom, length, material) {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 16, 1);
  geo.translate(0, length / 2, 0);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Create a rounded capsule-like segment between two 3D points in parent space.
 */
function placeSegmentBetween(parent, start, end, radiusStart, radiusEnd, material, addEndCap = true) {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  if (len < 1e-4) return null;

  const seg = createLimb(radiusEnd, radiusStart, len, material);
  seg.position.copy(start);
  seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(seg);

  if (addEndCap) {
    const cap = new THREE.Mesh(SHARED_SPHERE, material);
    cap.scale.setScalar(radiusEnd);
    cap.position.copy(end);
    cap.castShadow = true;
    cap.receiveShadow = true;
    parent.add(cap);
  }
  return seg;
}

/**
 * Build a sculpted hand with thumb and fingers resting naturally.
 */
function buildHand(material, sideSign, scale = 1.0) {
  const hand = new THREE.Group();

  const palm = new THREE.Mesh(SHARED_SPHERE, material);
  palm.scale.set(0.036 * scale, 0.015 * scale, 0.044 * scale);
  palm.castShadow = true;
  palm.receiveShadow = true;
  hand.add(palm);

  // Four gently curled fingers
  for (let i = 0; i < 4; i += 1) {
    const fx = (-0.022 + i * 0.0145) * scale;
    const fingerLen = (0.042 - Math.abs(i - 1.3) * 0.005) * scale;
    const finger = new THREE.Mesh(SHARED_SPHERE, material);
    finger.scale.set(0.0072 * scale, 0.0072 * scale, fingerLen * 0.55);
    finger.position.set(fx, -0.002 * scale, 0.042 * scale);
    finger.rotation.x = 0.12;
    finger.castShadow = true;
    hand.add(finger);
  }

  // Thumb
  const thumb = new THREE.Mesh(SHARED_SPHERE, material);
  thumb.scale.set(0.008 * scale, 0.008 * scale, 0.024 * scale);
  thumb.position.set(-sideSign * 0.032 * scale, -0.002 * scale, 0.018 * scale);
  thumb.rotation.y = -sideSign * 0.45;
  thumb.castShadow = true;
  hand.add(thumb);

  return hand;
}

/**
 * Build a clean dress shoe or flat resting on y = 0.
 */
function buildShoe(material, scale = 1.0, isHeel = false) {
  const shoe = new THREE.Group();

  const sole = new THREE.Mesh(SHARED_SPHERE, material);
  sole.scale.set(0.046 * scale, 0.022 * scale, 0.112 * scale);
  sole.position.set(0, 0.022 * scale, 0.032 * scale);
  sole.castShadow = true;
  sole.receiveShadow = true;
  shoe.add(sole);

  const upper = new THREE.Mesh(SHARED_SPHERE, material);
  upper.scale.set(0.042 * scale, 0.030 * scale, 0.088 * scale);
  upper.position.set(0, 0.032 * scale, 0.015 * scale);
  upper.castShadow = true;
  shoe.add(upper);

  if (isHeel) {
    const heel = new THREE.Mesh(SHARED_CYLINDER, material);
    heel.scale.set(0.016 * scale, 0.028 * scale, 0.016 * scale);
    heel.position.set(0, 0.014 * scale, -0.052 * scale);
    heel.castShadow = true;
    shoe.add(heel);
  }

  return shoe;
}

/**
 * Build seated lower body (hips, thighs resting on seatY=0.46, knees, shins, shoes on floor).
 * Local +Z is forward toward the table.
 */
function buildSeatedLegs(config) {
  const legs = new THREE.Group();
  const seatY = LAYOUT.chairSeatY; // 0.46
  const thighR = config.thighRadius;
  const shinR = config.shinRadius;
  const hipSpread = config.hipSpread;
  const trouserMat = config.trouserMat;

  // Pelvis base sitting on seat cushion
  const pelvis = new THREE.Mesh(SHARED_SPHERE, trouserMat);
  pelvis.scale.set(config.hipWidth, 0.072, 0.115);
  pelvis.position.set(0, seatY + 0.055, -0.02);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  legs.add(pelvis);

  [-1, 1].forEach((side) => {
    const hipPt = new THREE.Vector3(side * hipSpread, seatY + thighR + 0.004, 0.01);
    const kneePt = new THREE.Vector3(side * (hipSpread + 0.012), seatY + thighR - 0.012, 0.355);
    const anklePt = new THREE.Vector3(side * (hipSpread + 0.014), 0.055, 0.385);

    // Hip joint cap
    const hipCap = new THREE.Mesh(SHARED_SPHERE, trouserMat);
    hipCap.scale.setScalar(thighR);
    hipCap.position.copy(hipPt);
    hipCap.castShadow = true;
    legs.add(hipCap);

    // Thigh + Knee
    placeSegmentBetween(legs, hipPt, kneePt, thighR, thighR * 0.82, trouserMat, true);

    // Shin + Ankle
    placeSegmentBetween(legs, kneePt, anklePt, thighR * 0.78, shinR, trouserMat, false);

    // Shoe resting on floor y = 0
    const shoe = buildShoe(config.shoeMat, config.shoeScale, config.isHeel);
    shoe.position.set(anklePt.x, 0, anklePt.z + 0.01);
    shoe.rotation.y = side * 0.06;
    legs.add(shoe);
  });

  return legs;
}

/**
 * Build expressive, warmly lit readable procedural head & face.
 */
function buildHeadAndFace(spec) {
  const headGroup = new THREE.Group();
  const {
    skinMat,
    skinShadeMat,
    lipMat,
    irisMat,
    browMat,
    cheekMat,
    jawWidth,
    headScale,
  } = spec;

  const skull = new THREE.Group();
  skull.scale.setScalar(headScale);
  headGroup.add(skull);

  // Cranium
  const cranium = new THREE.Mesh(SHARED_SPHERE, skinMat);
  cranium.scale.set(0.076, 0.092, 0.086);
  cranium.position.set(0, 0.088, 0.002);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  skull.add(cranium);

  // Jaw / lower face
  const jaw = new THREE.Mesh(SHARED_SPHERE, skinMat);
  jaw.scale.set(jawWidth, 0.062, 0.072);
  jaw.position.set(0, 0.044, 0.016);
  jaw.castShadow = true;
  jaw.receiveShadow = true;
  skull.add(jaw);

  // Chin
  const chin = new THREE.Mesh(SHARED_SPHERE, skinMat);
  chin.scale.set(jawWidth * 0.56, 0.026, 0.032);
  chin.position.set(0, 0.016, 0.052);
  skull.add(chin);

  // Cheekbones (subtle warmth & fullness)
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(SHARED_SPHERE, cheekMat || skinMat);
    cheek.scale.set(0.028, 0.024, 0.024);
    cheek.position.set(side * 0.041, 0.062, 0.058);
    skull.add(cheek);
  });

  // Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(SHARED_SPHERE, skinShadeMat);
    ear.scale.set(0.012, 0.024, 0.017);
    ear.position.set(side * 0.074, 0.078, -0.004);
    ear.rotation.z = side * -0.1;
    ear.castShadow = true;
    skull.add(ear);
  });

  // Nose bridge + tip
  const noseBridge = new THREE.Mesh(SHARED_SPHERE, skinMat);
  noseBridge.scale.set(0.011, 0.024, 0.016);
  noseBridge.position.set(0, 0.078, 0.080);
  noseBridge.rotation.x = -0.22;
  skull.add(noseBridge);

  const noseTip = new THREE.Mesh(SHARED_SPHERE, skinMat);
  noseTip.scale.set(0.013, 0.011, 0.015);
  noseTip.position.set(0, 0.062, 0.087);
  skull.add(noseTip);

  // Eyes: whites, irises, pupils, specular catchlights, upper lid & brows
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.3,
    metalness: 0,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x101012,
    roughness: 0.18,
    metalness: 0,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x1c1715,
    roughness: 0.75,
    metalness: 0,
  });

  [-1, 1].forEach((side) => {
    const ex = side * 0.027;
    const ey = 0.088;
    const ez = 0.071;

    // Subtle socket shadow
    const socket = new THREE.Mesh(SHARED_SPHERE, skinShadeMat);
    socket.scale.set(0.017, 0.013, 0.010);
    socket.position.set(ex, ey, ez - 0.003);
    skull.add(socket);

    // Sclera / eye white
    const sclera = new THREE.Mesh(SHARED_SPHERE, eyeWhiteMat);
    sclera.scale.set(0.0125, 0.0092, 0.009);
    sclera.position.set(ex, ey, ez);
    skull.add(sclera);

    // Iris
    const iris = new THREE.Mesh(SHARED_SPHERE, irisMat);
    iris.scale.set(0.0068, 0.0068, 0.0045);
    iris.position.set(ex, ey, ez + 0.0062);
    skull.add(iris);

    // Pupil
    const pupil = new THREE.Mesh(SHARED_SPHERE, pupilMat);
    pupil.scale.set(0.0034, 0.0034, 0.003);
    pupil.position.set(ex, ey, ez + 0.0086);
    skull.add(pupil);

    // Specular catchlight
    const catchlight = new THREE.Mesh(SHARED_SPHERE, catchlightMat);
    catchlight.scale.setScalar(0.0016);
    catchlight.position.set(ex + 0.0022, ey + 0.0022, ez + 0.0104);
    skull.add(catchlight);

    // Upper lash line
    const lash = new THREE.Mesh(SHARED_SPHERE, lashMat);
    lash.scale.set(0.0135, 0.0025, 0.008);
    lash.position.set(ex, ey + 0.0072, ez + 0.002);
    skull.add(lash);

    // Eyebrow
    const brow = new THREE.Mesh(SHARED_SPHERE, browMat);
    brow.scale.set(0.0185, 0.0038, 0.006);
    brow.position.set(ex + side * 0.001, ey + 0.0175, ez + 0.002);
    brow.rotation.z = side * -0.09;
    skull.add(brow);
  });

  // Lips (subtle friendly smile)
  const upperLip = new THREE.Mesh(SHARED_SPHERE, lipMat);
  upperLip.scale.set(0.018, 0.0045, 0.008);
  upperLip.position.set(0, 0.041, 0.075);
  skull.add(upperLip);

  const lowerLip = new THREE.Mesh(SHARED_SPHERE, lipMat);
  lowerLip.scale.set(0.016, 0.0052, 0.008);
  lowerLip.position.set(0, 0.0345, 0.073);
  skull.add(lowerLip);

  // Subtle smile corners
  [-1, 1].forEach((side) => {
    const corner = new THREE.Mesh(SHARED_SPHERE, lipMat);
    corner.scale.set(0.0045, 0.0028, 0.005);
    corner.position.set(side * 0.0175, 0.0395, 0.071);
    corner.rotation.z = side * 0.35;
    skull.add(corner);
  });

  return { headGroup, skull };
}

/**
 * Add thin dark-rimmed glasses to a skull group.
 */
function addGlasses(skull) {
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.35,
    metalness: 0.45,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xdbeeff,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.16,
  });

  const glasses = new THREE.Group();
  glasses.position.set(0, 0.088, 0.084);

  [-1, 1].forEach((side) => {
    const rx = side * 0.027;
    // Frame ring
    const rimGeo = new THREE.TorusGeometry(0.0165, 0.0017, 8, 22);
    const rim = new THREE.Mesh(rimGeo, frameMat);
    rim.scale.set(1.12, 0.88, 1.0);
    rim.position.set(rx, 0, 0);
    glasses.add(rim);

    // Subtle lens
    const lensGeo = new THREE.CircleGeometry(0.0155, 18);
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.scale.set(1.1, 0.86, 1.0);
    lens.position.set(rx, 0, -0.0005);
    glasses.add(lens);

    // Temple arm going back to ear
    const templeGeo = new THREE.BoxGeometry(0.002, 0.0024, 0.088);
    const temple = new THREE.Mesh(templeGeo, frameMat);
    temple.position.set(side * 0.045, 0.002, -0.044);
    temple.rotation.y = side * -0.18;
    glasses.add(temple);
  });

  // Nose bridge
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0022, 0.0022), frameMat);
  bridge.position.set(0, 0.003, 0);
  glasses.add(bridge);

  skull.add(glasses);
}

/**
 * Hair style 1: Long dark wavy hair with full back coverage and side-swept front locks.
 */
function addLongWavyHair(skull) {
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1b1514,
    roughness: 0.68,
    metalness: 0.04,
  });
  const hairAccentMat = new THREE.MeshStandardMaterial({
    color: 0x2b201c,
    roughness: 0.72,
    metalness: 0.04,
  });

  const hair = new THREE.Group();

  // Full cranial cap covering top, sides, and back
  const topCap = new THREE.Mesh(SHARED_SPHERE, hairMat);
  topCap.scale.set(0.084, 0.092, 0.093);
  topCap.position.set(0, 0.104, -0.006);
  topCap.castShadow = true;
  hair.add(topCap);

  // Back-of-head volume
  const backMass = new THREE.Mesh(SHARED_SPHERE, hairMat);
  backMass.scale.set(0.082, 0.105, 0.068);
  backMass.position.set(0, 0.058, -0.042);
  backMass.castShadow = true;
  hair.add(backMass);

  // Cascading wavy back drape covering nape & upper back
  for (let i = -3; i <= 3; i += 1) {
    const t = i / 3;
    const strand = new THREE.Mesh(SHARED_SPHERE, i % 2 === 0 ? hairMat : hairAccentMat);
    strand.scale.set(0.028, 0.135, 0.032);
    strand.position.set(t * 0.062, -0.048, -0.064 + Math.abs(t) * 0.018);
    strand.rotation.x = 0.14;
    strand.rotation.z = t * 0.12;
    strand.castShadow = true;
    hair.add(strand);
  }

  // Side-swept front locks framing cheeks & shoulders
  [-1, 1].forEach((side) => {
    const upperSide = new THREE.Mesh(SHARED_SPHERE, hairMat);
    upperSide.scale.set(0.028, 0.085, 0.042);
    upperSide.position.set(side * 0.072, 0.082, 0.012);
    upperSide.rotation.z = side * -0.14;
    upperSide.castShadow = true;
    hair.add(upperSide);

    const waveLower = new THREE.Mesh(SHARED_SPHERE, hairAccentMat);
    waveLower.scale.set(0.024, 0.105, 0.030);
    waveLower.position.set(side * 0.078, -0.038, 0.008);
    waveLower.rotation.x = -0.18;
    waveLower.rotation.z = side * -0.08;
    waveLower.castShadow = true;
    hair.add(waveLower);
  });

  // Soft side-parted fringe
  const fringeL = new THREE.Mesh(SHARED_SPHERE, hairMat);
  fringeL.scale.set(0.052, 0.028, 0.042);
  fringeL.position.set(-0.028, 0.152, 0.048);
  fringeL.rotation.z = 0.28;
  hair.add(fringeL);

  const fringeR = new THREE.Mesh(SHARED_SPHERE, hairAccentMat);
  fringeR.scale.set(0.042, 0.024, 0.038);
  fringeR.position.set(0.038, 0.148, 0.044);
  fringeR.rotation.z = -0.32;
  hair.add(fringeR);

  skull.add(hair);
}

/**
 * Hair style 2: Short neat black hair with full crown & back coverage.
 */
function addShortNeatHair(skull) {
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x161619,
    roughness: 0.78,
    metalness: 0.02,
  });
  const hairMatSoft = new THREE.MeshStandardMaterial({
    color: 0x202126,
    roughness: 0.82,
    metalness: 0.02,
  });

  const hair = new THREE.Group();

  // Main crown cap
  const crown = new THREE.Mesh(SHARED_SPHERE, hairMat);
  crown.scale.set(0.081, 0.076, 0.090);
  crown.position.set(0, 0.114, -0.005);
  crown.castShadow = true;
  hair.add(crown);

  // Full back-of-head & nape coverage
  const backOcciput = new THREE.Mesh(SHARED_SPHERE, hairMat);
  backOcciput.scale.set(0.076, 0.074, 0.058);
  backOcciput.position.set(0, 0.076, -0.040);
  backOcciput.castShadow = true;
  hair.add(backOcciput);

  const nape = new THREE.Mesh(SHARED_SPHERE, hairMatSoft);
  nape.scale.set(0.064, 0.044, 0.040);
  nape.position.set(0, 0.032, -0.046);
  hair.add(nape);

  // Neat tapered temples & sideburns
  [-1, 1].forEach((side) => {
    const temple = new THREE.Mesh(SHARED_SPHERE, hairMatSoft);
    temple.scale.set(0.018, 0.048, 0.036);
    temple.position.set(side * 0.068, 0.102, 0.008);
    hair.add(temple);
  });

  // Subtle textured top wave
  const topSweep = new THREE.Mesh(SHARED_SPHERE, hairMatSoft);
  topSweep.scale.set(0.064, 0.026, 0.056);
  topSweep.position.set(-0.008, 0.162, 0.024);
  topSweep.rotation.z = 0.12;
  hair.add(topSweep);

  skull.add(hair);
}

/**
 * Hair style 3: Sleek chestnut bob / low-bun with full back coverage.
 */
function addChestnutBobLowBun(skull) {
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x5c3624,
    roughness: 0.62,
    metalness: 0.05,
  });
  const hairHighlightMat = new THREE.MeshStandardMaterial({
    color: 0x70432d,
    roughness: 0.66,
    metalness: 0.05,
  });
  const tieMat = new THREE.MeshStandardMaterial({
    color: 0x1d1e22,
    roughness: 0.7,
    metalness: 0,
  });

  const hair = new THREE.Group();

  // Sleek cranial cap
  const cap = new THREE.Mesh(SHARED_SPHERE, hairMat);
  cap.scale.set(0.082, 0.090, 0.091);
  cap.position.set(0, 0.104, -0.006);
  cap.castShadow = true;
  hair.add(cap);

  // Full back coverage
  const backSweep = new THREE.Mesh(SHARED_SPHERE, hairMat);
  backSweep.scale.set(0.078, 0.082, 0.062);
  backSweep.position.set(0, 0.064, -0.038);
  backSweep.castShadow = true;
  hair.add(backSweep);

  // Sleek bob sides tucked neatly behind/over ears
  [-1, 1].forEach((side) => {
    const bobSide = new THREE.Mesh(SHARED_SPHERE, hairHighlightMat);
    bobSide.scale.set(0.024, 0.072, 0.046);
    bobSide.position.set(side * 0.070, 0.078, 0.006);
    bobSide.rotation.x = 0.12;
    bobSide.castShadow = true;
    hair.add(bobSide);
  });

  // Side-parted sleek front
  const partL = new THREE.Mesh(SHARED_SPHERE, hairHighlightMat);
  partL.scale.set(0.048, 0.024, 0.038);
  partL.position.set(0.028, 0.154, 0.044);
  partL.rotation.z = -0.26;
  hair.add(partL);

  const partR = new THREE.Mesh(SHARED_SPHERE, hairMat);
  partR.scale.set(0.044, 0.024, 0.038);
  partR.position.set(-0.032, 0.150, 0.042);
  partR.rotation.z = 0.28;
  hair.add(partR);

  // Sculpted low bun at the nape
  const bun = new THREE.Mesh(SHARED_SPHERE, hairMat);
  bun.scale.set(0.042, 0.038, 0.038);
  bun.position.set(0, 0.038, -0.095);
  bun.castShadow = true;
  hair.add(bun);

  const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0045, 8, 18), tieMat);
  hairTie.position.set(0, 0.042, -0.076);
  hair.add(hairTie);

  skull.add(hair);
}

/**
 * Build upper torso (jacket/sweater + inner blouse/shirt + collar/lapels) + neck + arms resting on tabletop.
 */
function buildTorsoAndArms(spec) {
  const {
    outerMat,
    innerMat,
    skinMat,
    shoulderWidth,
    torsoWidth,
    torsoDepth,
    hasBlazerLapels,
    hasCollaredShirt,
    handScale,
    armPose,
  } = spec;

  const torsoGroup = new THREE.Group();

  // Waist / lower torso
  const waist = new THREE.Mesh(SHARED_SPHERE, outerMat);
  waist.scale.set(torsoWidth * 0.92, 0.145, torsoDepth * 0.92);
  waist.position.set(0, 0.13, 0);
  waist.castShadow = true;
  waist.receiveShadow = true;
  torsoGroup.add(waist);

  // Chest / upper torso
  const chest = new THREE.Mesh(SHARED_SPHERE, outerMat);
  chest.scale.set(torsoWidth, 0.165, torsoDepth);
  chest.position.set(0, 0.29, 0.01);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torsoGroup.add(chest);

  // Shoulder yoke
  const shoulders = new THREE.Mesh(SHARED_SPHERE, outerMat);
  shoulders.scale.set(shoulderWidth, 0.058, torsoDepth * 0.85);
  shoulders.position.set(0, 0.415, 0.0);
  shoulders.castShadow = true;
  torsoGroup.add(shoulders);

  // Inner blouse / shirt V-panel on front chest
  const innerFront = new THREE.Mesh(SHARED_SPHERE, innerMat);
  innerFront.scale.set(0.062, 0.135, 0.048);
  innerFront.position.set(0, 0.315, torsoDepth * 0.66);
  torsoGroup.add(innerFront);

  if (hasBlazerLapels) {
    [-1, 1].forEach((side) => {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.18, 0.016), outerMat);
      lapel.position.set(side * 0.048, 0.325, torsoDepth * 0.84);
      lapel.rotation.z = side * -0.18;
      lapel.rotation.y = side * 0.16;
      lapel.castShadow = true;
      torsoGroup.add(lapel);
    });
  }

  if (hasCollaredShirt) {
    [-1, 1].forEach((side) => {
      const collarWing = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.030, 0.016), innerMat);
      collarWing.position.set(side * 0.034, 0.445, 0.048);
      collarWing.rotation.z = side * -0.28;
      collarWing.rotation.y = side * 0.35;
      torsoGroup.add(collarWing);
    });
  }

  // Neck
  const neck = createLimb(0.042, 0.046, 0.095, skinMat);
  neck.position.set(0, 0.435, 0.008);
  torsoGroup.add(neck);

  // Arms: upper arm stays inside chair armrests (|x| <= 0.21), forearms rest cleanly on tabletop (y=0.75..0.78)
  const shoulderY = 0.405;
  const shoulderX = shoulderWidth * 0.92;

  [-1, 1].forEach((side) => {
    const pose = side < 0 ? armPose.left : armPose.right;
    const shoulderPt = new THREE.Vector3(side * shoulderX, shoulderY, 0.0);
    const elbowPt = new THREE.Vector3(side * pose.elbowX, pose.elbowY, pose.elbowZ);
    const wristPt = new THREE.Vector3(pose.wristX, pose.wristY, pose.wristZ);

    const shoulderCap = new THREE.Mesh(SHARED_SPHERE, outerMat);
    shoulderCap.scale.setScalar(0.046);
    shoulderCap.position.copy(shoulderPt);
    shoulderCap.castShadow = true;
    torsoGroup.add(shoulderCap);

    // Upper arm
    placeSegmentBetween(torsoGroup, shoulderPt, elbowPt, 0.045, 0.037, outerMat, true);

    // Forearm
    placeSegmentBetween(torsoGroup, elbowPt, wristPt, 0.034, 0.024, outerMat, false);

    // Subtle inner cuff at wrist
    const cuff = new THREE.Mesh(SHARED_SPHERE, innerMat);
    cuff.scale.set(0.027, 0.021, 0.027);
    cuff.position.copy(wristPt);
    torsoGroup.add(cuff);

    // Hand resting cleanly atop the tabletop
    const hand = buildHand(skinMat, side, handScale);
    hand.position.copy(wristPt).add(new THREE.Vector3(0, -0.004, 0.026));
    hand.rotation.x = -(spec.leanForward ?? 0.08);
    hand.rotation.y = pose.handYaw;
    torsoGroup.add(hand);
  });

  return torsoGroup;
}

/**
 * Build one complete seated colleague at (seatX, 0, seatZ) facing -Z and turning toward Main Man.
 */
function buildColleague(spec) {
  const personGroup = new THREE.Group();
  personGroup.position.set(spec.seatX, 0, spec.seatZ);
  // Chair faces -Z (rotation.y = Math.PI). Local +Z points toward -Z in world space.
  personGroup.rotation.y = Math.PI;

  // Seated legs remain aligned with the chair
  const legs = buildSeatedLegs(spec.legs);
  personGroup.add(legs);

  // Upper body pivot at hip/lower-spine height (just above seatY=0.46)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, LAYOUT.chairSeatY + 0.06, -0.03);
  torsoPivot.rotation.x = spec.leanForward;
  torsoPivot.rotation.y = spec.torsoYaw;
  personGroup.add(torsoPivot);

  const torsoGroup = buildTorsoAndArms({ ...spec.torso, leanForward: spec.leanForward });
  torsoPivot.add(torsoGroup);

  // Head pivot at top of neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.515, 0.012);
  headPivot.rotation.y = spec.headYaw;
  headPivot.rotation.x = spec.headPitch;
  torsoGroup.add(headPivot);

  const { headGroup, skull } = buildHeadAndFace(spec.face);
  headPivot.add(headGroup);

  if (spec.hasGlasses) {
    addGlasses(skull);
  }
  spec.addHair(skull);

  return {
    name: spec.name,
    role: spec.role,
    group: personGroup,
    torsoPivot,
    headPivot,
    baseTorsoX: spec.leanForward,
    baseTorsoY: spec.torsoYaw,
    baseHeadX: spec.headPitch,
    baseHeadY: spec.headYaw,
    phase: spec.phase,
  };
}

/**
 * Create the three distinct seated colleagues on the opposite-side chairs
 * (z = -0.20, x = -0.55, +0.45, +1.45), facing across the table toward the Main Man.
 *
 * @param {object} _textures - Shared procedural textures (optional).
 * @returns {{ group: THREE.Group, people: Array, update: (t: number) => void }}
 */
export function createColleagues(_textures) {
  const group = new THREE.Group();
  group.name = 'colleagues-group';

  const seatZ = LAYOUT.rightSeatsZ; // -0.20
  const [x1, x2, x3] = LAYOUT.rightSeatsX; // [-0.55, 0.45, 1.45]

  // Note on local coordinates inside torsoPivot (y = 0.52 in world, rotated by Math.PI):
  // Tabletop top surface is at world y = 0.75 -> local y ≈ 0.23..0.255.
  // Tabletop near edge is at world z = -0.48 -> local z ≈ 0.28..0.52.

  // 1. Woman at x = -0.55: warm olive skin, long dark wavy hair, camel blazer over ivory blouse
  const colleague1 = buildColleague({
    name: 'colleague-1',
    role: 'Woman (Camel Blazer)',
    seatX: x1,
    seatZ,
    leanForward: 0.08,
    torsoYaw: 0.09,
    headYaw: 0.16,
    headPitch: 0.04,
    phase: 0.0,
    hasGlasses: false,
    addHair: addLongWavyHair,
    legs: {
      trouserMat: new THREE.MeshStandardMaterial({ color: 0x252830, roughness: 0.86, metalness: 0 }),
      shoeMat: new THREE.MeshStandardMaterial({ color: 0x1b181a, roughness: 0.55, metalness: 0.05 }),
      hipWidth: 0.165,
      hipSpread: 0.092,
      thighRadius: 0.060,
      shinRadius: 0.038,
      shoeScale: 0.92,
      isHeel: true,
    },
    torso: {
      outerMat: new THREE.MeshStandardMaterial({ color: 0xc19a6b, roughness: 0.78, metalness: 0 }),
      innerMat: new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.72, metalness: 0 }),
      skinMat: new THREE.MeshStandardMaterial({ color: 0xc99672, roughness: 0.82, metalness: 0 }),
      shoulderWidth: 0.172,
      torsoWidth: 0.138,
      torsoDepth: 0.098,
      hasBlazerLapels: true,
      hasCollaredShirt: false,
      handScale: 0.92,
      armPose: {
        left: {
          elbowX: 0.195,
          elbowY: 0.292,
          elbowZ: 0.16,
          wristX: -0.105,
          wristY: 0.296,
          wristZ: 0.385,
          handYaw: 0.22,
        },
        right: {
          elbowX: 0.195,
          elbowY: 0.292,
          elbowZ: 0.17,
          wristX: 0.085,
          wristY: 0.298,
          wristZ: 0.405,
          handYaw: -0.25,
        },
      },
    },
    face: {
      skinMat: new THREE.MeshStandardMaterial({ color: 0xc99672, roughness: 0.82, metalness: 0 }),
      skinShadeMat: new THREE.MeshStandardMaterial({ color: 0xb5815e, roughness: 0.86, metalness: 0 }),
      lipMat: new THREE.MeshStandardMaterial({ color: 0xa66155, roughness: 0.65, metalness: 0 }),
      irisMat: new THREE.MeshStandardMaterial({ color: 0x3a2419, roughness: 0.35, metalness: 0 }),
      browMat: new THREE.MeshStandardMaterial({ color: 0x1e1614, roughness: 0.8, metalness: 0 }),
      cheekMat: new THREE.MeshStandardMaterial({ color: 0xc98b6c, roughness: 0.84, metalness: 0 }),
      jawWidth: 0.055,
      headScale: 0.96,
    },
  });

  // 2. Man at x = +0.45: warm medium-brown skin, short neat black hair, thin dark-rimmed glasses, forest-green knit sweater over white collared shirt
  const colleague2 = buildColleague({
    name: 'colleague-2',
    role: 'Man (Forest-Green Sweater)',
    seatX: x2,
    seatZ,
    leanForward: 0.07,
    torsoYaw: 0.16,
    headYaw: 0.38,
    headPitch: 0.03,
    phase: 2.1,
    hasGlasses: true,
    addHair: addShortNeatHair,
    legs: {
      trouserMat: new THREE.MeshStandardMaterial({ color: 0x32373f, roughness: 0.88, metalness: 0 }),
      shoeMat: new THREE.MeshStandardMaterial({ color: 0x2b1d17, roughness: 0.58, metalness: 0.04 }),
      hipWidth: 0.175,
      hipSpread: 0.105,
      thighRadius: 0.064,
      shinRadius: 0.042,
      shoeScale: 1.04,
      isHeel: false,
    },
    torso: {
      outerMat: new THREE.MeshStandardMaterial({ color: 0x214a35, roughness: 0.88, metalness: 0 }),
      innerMat: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.72, metalness: 0 }),
      skinMat: new THREE.MeshStandardMaterial({ color: 0x8d5b3e, roughness: 0.82, metalness: 0 }),
      shoulderWidth: 0.195,
      torsoWidth: 0.156,
      torsoDepth: 0.108,
      hasBlazerLapels: false,
      hasCollaredShirt: true,
      handScale: 1.04,
      armPose: {
        left: {
          elbowX: 0.215,
          elbowY: 0.295,
          elbowZ: 0.15,
          wristX: -0.075,
          wristY: 0.300,
          wristZ: 0.395,
          handYaw: 0.32,
        },
        right: {
          elbowX: 0.215,
          elbowY: 0.295,
          elbowZ: 0.15,
          wristX: 0.065,
          wristY: 0.300,
          wristZ: 0.395,
          handYaw: -0.32,
        },
      },
    },
    face: {
      skinMat: new THREE.MeshStandardMaterial({ color: 0x8d5b3e, roughness: 0.82, metalness: 0 }),
      skinShadeMat: new THREE.MeshStandardMaterial({ color: 0x774930, roughness: 0.86, metalness: 0 }),
      lipMat: new THREE.MeshStandardMaterial({ color: 0x6f4033, roughness: 0.72, metalness: 0 }),
      irisMat: new THREE.MeshStandardMaterial({ color: 0x231712, roughness: 0.35, metalness: 0 }),
      browMat: new THREE.MeshStandardMaterial({ color: 0x161517, roughness: 0.82, metalness: 0 }),
      cheekMat: new THREE.MeshStandardMaterial({ color: 0x89563a, roughness: 0.84, metalness: 0 }),
      jawWidth: 0.062,
      headScale: 1.02,
    },
  });

  // 3. Woman at x = +1.45: fair-rosy skin, sleek chestnut bob/low-bun, terracotta blouse under charcoal blazer
  const colleague3 = buildColleague({
    name: 'colleague-3',
    role: 'Woman (Charcoal Blazer)',
    seatX: x3,
    seatZ,
    leanForward: 0.09,
    torsoYaw: 0.22,
    headYaw: 0.46,
    headPitch: 0.04,
    phase: 4.2,
    hasGlasses: false,
    addHair: addChestnutBobLowBun,
    legs: {
      trouserMat: new THREE.MeshStandardMaterial({ color: 0x202329, roughness: 0.86, metalness: 0 }),
      shoeMat: new THREE.MeshStandardMaterial({ color: 0x191a1f, roughness: 0.52, metalness: 0.06 }),
      hipWidth: 0.162,
      hipSpread: 0.090,
      thighRadius: 0.058,
      shinRadius: 0.037,
      shoeScale: 0.90,
      isHeel: true,
    },
    torso: {
      outerMat: new THREE.MeshStandardMaterial({ color: 0x2f333a, roughness: 0.78, metalness: 0 }),
      innerMat: new THREE.MeshStandardMaterial({ color: 0xc25a3c, roughness: 0.74, metalness: 0 }),
      skinMat: new THREE.MeshStandardMaterial({ color: 0xebc2b0, roughness: 0.82, metalness: 0 }),
      shoulderWidth: 0.168,
      torsoWidth: 0.134,
      torsoDepth: 0.096,
      hasBlazerLapels: true,
      hasCollaredShirt: false,
      handScale: 0.90,
      armPose: {
        left: {
          elbowX: 0.192,
          elbowY: 0.296,
          elbowZ: 0.16,
          wristX: -0.095,
          wristY: 0.302,
          wristZ: 0.395,
          handYaw: 0.18,
        },
        right: {
          elbowX: 0.192,
          elbowY: 0.296,
          elbowZ: 0.15,
          wristX: 0.115,
          wristY: 0.299,
          wristZ: 0.365,
          handYaw: -0.16,
        },
      },
    },
    face: {
      skinMat: new THREE.MeshStandardMaterial({ color: 0xebc2b0, roughness: 0.82, metalness: 0 }),
      skinShadeMat: new THREE.MeshStandardMaterial({ color: 0xd9aa96, roughness: 0.86, metalness: 0 }),
      lipMat: new THREE.MeshStandardMaterial({ color: 0xc46b66, roughness: 0.62, metalness: 0 }),
      irisMat: new THREE.MeshStandardMaterial({ color: 0x4b6b58, roughness: 0.32, metalness: 0 }),
      browMat: new THREE.MeshStandardMaterial({ color: 0x563222, roughness: 0.78, metalness: 0 }),
      cheekMat: new THREE.MeshStandardMaterial({ color: 0xe3a095, roughness: 0.84, metalness: 0 }),
      jawWidth: 0.053,
      headScale: 0.95,
    },
  });

  const people = [colleague1, colleague2, colleague3];
  people.forEach((p) => group.add(p.group));

  function update(t) {
    for (let i = 0; i < people.length; i += 1) {
      const p = people[i];
      const w = t + p.phase;
      p.torsoPivot.rotation.x = p.baseTorsoX + Math.sin(w * 1.15) * 0.012;
      p.torsoPivot.rotation.y = p.baseTorsoY + Math.sin(w * 0.55) * 0.015;
      p.headPivot.rotation.x = p.baseHeadX + Math.sin(w * 0.9 + 0.7) * 0.018;
      p.headPivot.rotation.y = p.baseHeadY + Math.sin(w * 0.65) * 0.032;
    }
  }

  return { group, people, update };
}
