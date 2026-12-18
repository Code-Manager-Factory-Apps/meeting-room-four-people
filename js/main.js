import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA_PRESETS, ROOM } from './constants.js';
import { createTextures } from './textures.js';
import { createRoom } from './room.js';
import { createExterior } from './exterior.js';
import { createFurniture } from './furniture.js';
import { createColleagues } from './colleagues.js';
import { createMainMan } from './mainMan.js';

const canvas = document.querySelector('#scene-canvas');
const loading = document.querySelector('#loading-overlay');
const loadingTitle = document.querySelector('#loading-title');
const loadingDetail = document.querySelector('#loading-detail');
const errorToast = document.querySelector('#error-toast');
const presetBar = document.querySelector('#preset-bar');
const currentView = document.querySelector('#current-view');
const orbitButton = document.querySelector('#btn-orbit');
const fullscreenButton = document.querySelector('#btn-fullscreen');
const refsButton = document.querySelector('#btn-refs');
const refsDrawer = document.querySelector('#refs-drawer');

const INNER_BOUNDS = {
  minX: -ROOM.halfW + 0.15,
  maxX: ROOM.halfW - 0.16,
  minY: 0.35,
  maxY: ROOM.height - 0.16,
  minZ: -ROOM.halfD + 0.16,
  maxZ: ROOM.halfD - 0.16,
};

const clampOrigin = new THREE.Vector3();
const clampRay = new THREE.Vector3();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x69717a);

const initialPreset = CAMERA_PRESETS.find((preset) => preset.id === 'photo') ?? CAMERA_PRESETS[0];
const camera = new THREE.PerspectiveCamera(initialPreset.fov, 1, 0.05, 120);
camera.position.fromArray(initialPreset.pos);

let renderer;
let controls;
let roomParts;
let mainMan;
let colleagues;
let animationStart = performance.now();
let cameraTween = null;
let activePresetId = initialPreset.id;
let userMovedCamera = false;

function getViewportAspect() {
  const width = Math.max(1, canvas?.clientWidth || window.innerWidth || 1);
  const height = Math.max(1, canvas?.clientHeight || window.innerHeight || 1);
  return width / height;
}

function resolvePresetForAspect(preset, aspect = getViewportAspect()) {
  if (!preset.mobile || aspect >= 1.15) {
    return {
      pos: [...preset.pos],
      target: [...preset.target],
      fov: preset.fov,
    };
  }

  if (preset.id === 'top') {
    if (aspect < 0.95) {
      const targetHeight = Math.max(preset.mobile.pos[1], (ROOM.depth * 0.56) / (Math.tan(THREE.MathUtils.degToRad(preset.mobile.fov * 0.5)) * Math.max(aspect, 0.38)));
      return {
        pos: [preset.mobile.pos[0], Math.min(13.8, targetHeight), preset.mobile.pos[2]],
        target: [...preset.mobile.target],
        fov: preset.mobile.fov,
      };
    }
    const targetHeight = Math.max(preset.pos[1], (ROOM.width * 0.56) / (Math.tan(THREE.MathUtils.degToRad(preset.fov * 0.5)) * aspect));
    return {
      pos: [preset.pos[0], Math.min(11.5, targetHeight), preset.pos[2]],
      target: [...preset.target],
      fov: preset.fov,
    };
  }

  const blend = THREE.MathUtils.clamp((aspect - 0.72) / (1.15 - 0.72), 0, 1);
  const pos = [
    THREE.MathUtils.lerp(preset.mobile.pos[0], preset.pos[0], blend),
    THREE.MathUtils.lerp(preset.mobile.pos[1], preset.pos[1], blend),
    THREE.MathUtils.lerp(preset.mobile.pos[2], preset.pos[2], blend),
  ];
  const target = [
    THREE.MathUtils.lerp(preset.mobile.target[0], preset.target[0], blend),
    THREE.MathUtils.lerp(preset.mobile.target[1], preset.target[1], blend),
    THREE.MathUtils.lerp(preset.mobile.target[2], preset.target[2], blend),
  ];
  let fov = THREE.MathUtils.lerp(preset.mobile.fov, preset.fov, blend);

  if (aspect < 0.45) {
    const baseTanH = Math.tan(THREE.MathUtils.degToRad(fov * 0.5)) * 0.46;
    fov = Math.min(122, THREE.MathUtils.radToDeg(2 * Math.atan(baseTanH / Math.max(aspect, 0.36))));
  }

  return { pos, target, fov };
}

function applyControlLimits(presetId) {
  if (!controls) return;
  if (presetId === 'top') {
    controls.minDistance = 2.5;
    controls.maxDistance = 14.5;
    controls.minPolarAngle = 0.04;
    controls.maxPolarAngle = Math.PI * 0.34;
  } else {
    controls.minDistance = 0.85;
    controls.maxDistance = 7.2;
    controls.minPolarAngle = 0.32;
    controls.maxPolarAngle = Math.PI * 0.56;
  }
}

function clampCameraInsideRoom() {
  if (!controls) return;
  if (activePresetId === 'top' || cameraTween?.allowOverhead) return;

  clampOrigin.set(
    THREE.MathUtils.clamp(controls.target.x, INNER_BOUNDS.minX + 0.02, INNER_BOUNDS.maxX - 0.02),
    THREE.MathUtils.clamp(controls.target.y, INNER_BOUNDS.minY + 0.02, INNER_BOUNDS.maxY - 0.02),
    THREE.MathUtils.clamp(controls.target.z, INNER_BOUNDS.minZ + 0.02, INNER_BOUNDS.maxZ - 0.02),
  );
  clampRay.subVectors(camera.position, clampOrigin);

  let maxT = 1;
  const checkAxis = (originVal, dirVal, minVal, maxVal) => {
    if (Math.abs(dirVal) < 1e-6) return;
    if (dirVal < 0) {
      const t = (minVal - originVal) / dirVal;
      if (t >= 0 && t < maxT) maxT = t;
    } else {
      const t = (maxVal - originVal) / dirVal;
      if (t >= 0 && t < maxT) maxT = t;
    }
  };

  checkAxis(clampOrigin.x, clampRay.x, INNER_BOUNDS.minX, INNER_BOUNDS.maxX);
  checkAxis(clampOrigin.y, clampRay.y, INNER_BOUNDS.minY, INNER_BOUNDS.maxY);
  checkAxis(clampOrigin.z, clampRay.z, INNER_BOUNDS.minZ, INNER_BOUNDS.maxZ);

  if (maxT < 1) {
    if (maxT * clampRay.length() >= 0.65) {
      camera.position.copy(clampOrigin).addScaledVector(clampRay, maxT);
    } else {
      camera.position.set(
        THREE.MathUtils.clamp(camera.position.x, INNER_BOUNDS.minX, INNER_BOUNDS.maxX),
        THREE.MathUtils.clamp(camera.position.y, INNER_BOUNDS.minY, INNER_BOUNDS.maxY),
        THREE.MathUtils.clamp(camera.position.z, INNER_BOUNDS.minZ, INNER_BOUNDS.maxZ),
      );
    }
  }
}

function showError(message) {
  errorToast.textContent = message;
  errorToast.hidden = false;
  loading.classList.add('is-hidden');
}

function setLoading(title, detail) {
  loadingTitle.textContent = title;
  loadingDetail.textContent = detail;
}

function setCeilingVisibility() {
  if (roomParts?.ceilingGroup) roomParts.ceilingGroup.visible = camera.position.y <= 2.65;
}

function updateFullscreenButton() {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenButton.setAttribute('aria-label', `${isFullscreen ? 'Exit' : 'Enter'} fullscreen (F)`);
  fullscreenButton.title = `${isFullscreen ? 'Exit' : 'Enter'} fullscreen (F)`;
  fullscreenButton.classList.toggle('is-active', isFullscreen);
}

function updateOrbitButton() {
  const enabled = Boolean(controls?.autoRotate);
  orbitButton.setAttribute('aria-pressed', String(enabled));
  orbitButton.title = `${enabled ? 'Stop' : 'Start'} automatic orbit (O)`;
}

function selectPreset(preset, button) {
  if (!preset || !controls) return;
  const previousPresetId = activePresetId;
  activePresetId = preset.id;
  userMovedCamera = false;
  applyControlLimits(preset.id);
  currentView.textContent = preset.label;
  presetBar.querySelectorAll('.preset-button').forEach((item) => {
    const active = item.dataset.preset === preset.id;
    item.setAttribute('aria-pressed', String(active));
  });
  if (button && window.matchMedia('(max-width: 760px)').matches) {
    button.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }

  const resolved = resolvePresetForAspect(preset);
  cameraTween = {
    startedAt: performance.now(),
    duration: 920,
    startPosition: camera.position.clone(),
    endPosition: new THREE.Vector3(...resolved.pos),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(...resolved.target),
    startFov: camera.fov,
    endFov: resolved.fov,
    allowOverhead: preset.id === 'top' || previousPresetId === 'top',
  };
}

function buildPresetButtons() {
  presetBar.replaceChildren();
  CAMERA_PRESETS.forEach((preset, index) => {
    const button = document.createElement('button');
    button.className = 'preset-button';
    button.type = 'button';
    button.dataset.preset = preset.id;
    button.setAttribute('aria-pressed', String(preset.id === initialPreset.id));
    button.setAttribute('aria-label', `${preset.label}, shortcut ${index + 1}`);
    button.innerHTML = `${preset.label}<span class="preset-key" aria-hidden="true">${index + 1}</span>`;
    button.addEventListener('click', () => selectPreset(preset, button));
    presetBar.append(button);
  });
}

function resizeRenderer() {
  if (!renderer) return;
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;

  if (!userMovedCamera && controls) {
    const activePreset = CAMERA_PRESETS.find((item) => item.id === activePresetId);
    if (activePreset) {
      const resolved = resolvePresetForAspect(activePreset, camera.aspect);
      if (cameraTween) {
        cameraTween.endPosition.set(...resolved.pos);
        cameraTween.endTarget.set(...resolved.target);
        cameraTween.endFov = resolved.fov;
      } else {
        camera.position.fromArray(resolved.pos);
        controls.target.fromArray(resolved.target);
        camera.fov = resolved.fov;
        controls.update();
      }
    }
  }

  camera.updateProjectionMatrix();
}

function advanceCameraTween(now) {
  if (!cameraTween) return;
  const tween = cameraTween;
  const raw = THREE.MathUtils.clamp((now - tween.startedAt) / tween.duration, 0, 1);
  const eased = raw * raw * (3 - 2 * raw);
  camera.position.lerpVectors(tween.startPosition, tween.endPosition, eased);
  controls.target.lerpVectors(tween.startTarget, tween.endTarget, eased);
  camera.fov = THREE.MathUtils.lerp(tween.startFov, tween.endFov, eased);
  camera.updateProjectionMatrix();
  if (raw >= 1) cameraTween = null;
}

function animate(now) {
  if (!renderer || !controls) return;
  advanceCameraTween(now);
  controls.update();
  clampCameraInsideRoom();
  setCeilingVisibility();

  const elapsed = (now - animationStart) / 1000;
  mainMan?.update(elapsed);
  colleagues?.update(elapsed);
  renderer.render(scene, camera);
}

async function enterFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else throw new Error('Fullscreen is not available in this browser.');
  } catch (error) {
    errorToast.textContent = error instanceof Error ? error.message : 'Fullscreen could not be opened.';
    errorToast.hidden = false;
    window.setTimeout(() => { errorToast.hidden = true; }, 3000);
  }
}

function toggleReferences(forceOpen = null) {
  const shouldOpen = forceOpen ?? refsDrawer.hidden;
  refsDrawer.hidden = !shouldOpen;
  refsButton.setAttribute('aria-expanded', String(shouldOpen));
  refsButton.title = shouldOpen ? 'Hide reference photos' : 'Show reference photos';
}

function handleKeydown(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;

  const key = event.key.toLowerCase();
  if (/^[1-7]$/.test(key)) {
    const preset = CAMERA_PRESETS[Number(key) - 1];
    if (preset) {
      event.preventDefault();
      selectPreset(preset);
    }
  } else if (key === 'o') {
    controls.autoRotate = !controls.autoRotate;
    updateOrbitButton();
  } else if (key === 'f') {
    event.preventDefault();
    void enterFullscreen();
  } else if (key === 'escape' && !refsDrawer.hidden) {
    toggleReferences(false);
  }
}

async function initialize() {
  if (!canvas || !loading || !presetBar) throw new Error('The scene shell could not be initialized.');
  buildPresetButtons();

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x59636b, 1);

  const initialFraming = resolvePresetForAspect(initialPreset, getViewportAspect());
  camera.fov = initialFraming.fov;
  camera.position.fromArray(initialFraming.pos);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.fromArray(initialFraming.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enableZoom = true;
  controls.enablePan = false;
  controls.rotateSpeed = 0.68;
  controls.zoomSpeed = 0.82;
  controls.autoRotateSpeed = 0.38;
  applyControlLimits(initialPreset.id);
  controls.addEventListener('start', () => {
    cameraTween = null;
    userMovedCamera = true;
  });
  controls.update();

  resizeRenderer();
  window.addEventListener('resize', resizeRenderer, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(resizeRenderer).observe(canvas);

  setLoading('Building the scene', 'Creating room details and seated colleagues…');
  const textures = createTextures();
  const exterior = createExterior();
  roomParts = createRoom(textures);
  const furniture = createFurniture(textures);
  colleagues = createColleagues(textures);
  scene.add(exterior.group, roomParts.group, furniture.group, colleagues.group);

  setLoading('Finishing the room', 'Loading the portrait likeness…');
  mainMan = await createMainMan(textures);
  scene.add(mainMan.group);
  setCeilingVisibility();

  orbitButton.addEventListener('click', () => {
    controls.autoRotate = !controls.autoRotate;
    updateOrbitButton();
  });
  fullscreenButton.addEventListener('click', () => { void enterFullscreen(); });
  refsButton.addEventListener('click', () => toggleReferences());
  document.querySelector('#btn-close-refs')?.addEventListener('click', () => toggleReferences(false));
  document.addEventListener('fullscreenchange', updateFullscreenButton);
  document.addEventListener('keydown', handleKeydown);
  updateFullscreenButton();
  updateOrbitButton();

  animationStart = performance.now();
  animate(animationStart);
  loading.classList.add('is-hidden');
  renderer.setAnimationLoop(animate);

  window.__MEETING_ROOM__ = {
    scene,
    camera,
    renderer,
    controls,
    presets: CAMERA_PRESETS,
    room: roomParts,
    furniture,
    colleagues,
    mainMan,
    selectPreset: (id) => {
      const preset = CAMERA_PRESETS.find((item) => item.id === id);
      if (preset) selectPreset(preset);
    },
    get activePresetId() { return activePresetId; },
  };
}

initialize().catch((error) => {
  console.error('Meeting room failed to initialize:', error);
  showError(`The 3D room could not be loaded. ${error instanceof Error ? error.message : 'Please reload the page.'}`);
});
