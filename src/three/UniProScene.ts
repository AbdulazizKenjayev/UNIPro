import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { createEnvironments } from './environments';
import { createLionSculpture } from './lionSculpture';
import { applyFinishPreset, createLionMaterials } from './materials';
import { MotionBlurPass, computeMotionBlurParams } from './motionBlurPass';
import { createRoarAudio } from './roarAudio';
import {
  computeBloomState,
  computeIntroLaserPulse,
  computeNodeScatterIntensity,
  computeRoarCinematicFx,
  computeSequenceState,
  computeShockwaveEnvelope,
  type FinishPreset,
  type SequencePhase,
  type SequenceState,
} from './uniproBlueprint';
import { createWalkingLion } from './walkingLion';

export interface UniProSceneCallbacks {
  onPhaseChange?: (
    phase: SequencePhase,
    label: string,
    introDone: boolean,
    finalReady: boolean,
  ) => void;
  onLionScreenAnchor?: (xPct: number, yPct: number, visible: boolean) => void;
  onWebGLFallback?: () => void;
}

export interface UniProSceneHandle {
  setScrollProgress: (progress: number) => void;
  setFinishPreset: (preset: FinishPreset) => void;
  setBloomEnabled: (enabled: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setOrbitEnabled: (enabled: boolean) => void;
  setPaused: (paused: boolean) => void;
  replayIntro: () => void;
  skipIntro: () => void;
  resetCamera: () => void;
  dispose: () => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _baseCamPos = new THREE.Vector3(0, 0.50, 1.95);
const _currentLook = new THREE.Vector3(0, 0.50, -0.75);
const _bgDarkEyes = new THREE.Color(0x02040a);
const _bgStudio = new THREE.Color(0x020b1e);
const _bgEdu = new THREE.Color(0x030e26);
const _bgTech = new THREE.Color(0x020919);
const _bgConsult = new THREE.Color(0x030f28);
const _bgFinal = new THREE.Color(0x1653a3);
const _bgMixed = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2(99, 99);
const _clickNdc = new THREE.Vector2();
const _rayHits: THREE.Intersection[] = [];
const _lionWorldCenter = new THREE.Vector3();
const _currLionNdc = new THREE.Vector3();
const _prevLionNdc = new THREE.Vector3();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.5);
const _cursorPlane = new THREE.Plane();
const _camForward = new THREE.Vector3();
const _cursorWorld = new THREE.Vector3();
const _shockOriginWorld = new THREE.Vector3();
const _hudAnchorWorld = new THREE.Vector3();
const _hudAnchorNdc = new THREE.Vector3();

function isInteractiveUiTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(target.closest('button, a, input, textarea, select, [role="dialog"], [data-ui-interactive]'))
  );
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function mountUniProScene(
  container: HTMLElement,
  options: {
    autostart?: boolean;
    callbacks?: UniProSceneCallbacks;
  } = {},
): UniProSceneHandle {
  const isSoftwareGl = detectSoftwareWebGL();
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const maxDpr = isCoarsePointer ? 1.5 : 2;
  const getPixelRatio = () => (isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));

  let renderer: THREE.WebGLRenderer;

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    options.callbacks?.onWebGLFallback?.();
    return {
      setScrollProgress: () => {},
      setFinishPreset: () => {},
      setBloomEnabled: () => {},
      setSoundEnabled: () => {},
      setOrbitEnabled: () => {},
      setPaused: () => {},
      replayIntro: () => {},
      skipIntro: () => {},
      resetCamera: () => {},
      dispose: () => {},
    };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.setPixelRatio(getPixelRatio());
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  const scene = new THREE.Scene();
  scene.background = _bgDarkEyes.clone();
  scene.fog = new THREE.FogExp2(0x03060f, 0.045);

  const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 60);
  camera.position.copy(_baseCamPos);
  camera.lookAt(_currentLook);

  // Mandatory Studio Environment Reflection Map on every device
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  // Balanced Lightweight 3-Point Studio Lighting (Warm Amber Key + Cool Fill/Rim)
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x050a18, 0.78);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1db, 2.0);
  keyLight.position.set(3.6, 5.0, 4.4);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(512, 512);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -2.5;
  keyLight.shadow.camera.right = 2.5;
  keyLight.shadow.camera.top = 2.5;
  keyLight.shadow.camera.bottom = -2.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
  fillLight.position.set(-4.0, 1.2, 3.2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x2563eb, 1.75);
  rimLight.position.set(0.2, 2.8, -4.2);
  scene.add(rimLight);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const lionMaterials = createLionMaterials(isSoftwareGl, maxAniso);
  const walkingLion = createWalkingLion(lionMaterials);
  scene.add(walkingLion.root);
  scene.add(walkingLion.roarLogoRoot);
  scene.add(walkingLion.floorFxRoot);

  const lion = createLionSculpture(lionMaterials);
  scene.add(lion.root);

  const roarAudio = createRoarAudio();
  const unlockAudio = () => roarAudio.unlock();
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('wheel', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });

  const env = createEnvironments(isSoftwareGl);
  scene.add(env.root);

  // OrbitControls for optional Free-Inspect mode
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 1.9;
  controls.maxDistance = 6.5;
  controls.enabled = false;

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Post-processing EffectComposer with HDR HalfFloat target + MotionBlurPass + UnrealBloomPass + OutputPass
  const initWidth = container.clientWidth || window.innerWidth;
  const initHeight = Math.max(1, container.clientHeight || window.innerHeight);
  let composer: EffectComposer | null = null;
  let motionBlurPass: MotionBlurPass | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let renderTarget: THREE.WebGLRenderTarget | null = null;

  if (!isSoftwareGl) {
    const pixelRatio = renderer.getPixelRatio();
    renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(initWidth * pixelRatio)),
      Math.max(1, Math.floor(initHeight * pixelRatio)),
      {
        type: THREE.HalfFloatType,
        samples: 0,
      },
    );
    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(initWidth, initHeight);

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    motionBlurPass = new MotionBlurPass(
      Math.max(1, Math.floor(initWidth * pixelRatio)),
      Math.max(1, Math.floor(initHeight * pixelRatio)),
    );
    composer.addPass(motionBlurPass);

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(initWidth * 0.5), Math.floor(initHeight * 0.5)),
      0.95,
      0.48,
      0.92,
    );
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);
  }

  // Mutable animation state
  let targetScroll = 0;
  let dampedScroll = 0;
  let prevDampedScroll = 0;
  let smoothedScrollSpeed = 0;
  let phaseScatterPulse = 0;
  let scatterIntensity = 0;
  let hasPrevNdc = false;
  let introProgress = options.autostart ? 1 : 0;
  let elapsed = 0;
  let isPaused = false;
  let orbitEnabled = false;
  let bloomEnabled = true;
  let wasRoaring = false;
  let lastReportedPhase: SequencePhase | null = null;
  let lastReportedIntroDone: boolean | null = null;
  let lastReportedFinalReady: boolean | null = null;
  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let pointerInsideCanvas = false;
  let isCanvasPointerDown = false;
  let hoverIntensity = 0;
  let cursorActive = 0;
  let shockActive = false;
  let shockProgress = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let gyroTargetX = 0;
  let gyroTargetY = 0;
  let parallaxX = 0;
  let parallaxY = 0;

  const updatePointerNdc = (clientX: number, clientY: number, out: THREE.Vector2): boolean => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    if (nx >= -1 && nx <= 1 && ny >= -1 && ny <= 1) {
      out.set(nx, ny);
      return true;
    }
    return false;
  };

  const triggerClickShockwave = (clientX: number, clientY: number) => {
    if (disposed || isPaused) return;
    if (!updatePointerNdc(clientX, clientY, _clickNdc)) return;

    camera.updateMatrixWorld();
    _raycaster.setFromCamera(_clickNdc, camera);

    let hitFound = false;
    const walkTargets = walkingLion.getHoverTargets();
    if (walkTargets.length > 0) {
      walkingLion.root.updateMatrixWorld();
      _rayHits.length = 0;
      _raycaster.intersectObjects(walkTargets, false, _rayHits);
      if (_rayHits.length > 0) {
        _shockOriginWorld.copy(_rayHits[0].point);
        hitFound = true;
      }
    }
    if (!hitFound && lion.root.visible) {
      lion.root.updateMatrixWorld();
      _rayHits.length = 0;
      _raycaster.intersectObject(lion.root, true, _rayHits);
      if (_rayHits.length > 0) {
        _shockOriginWorld.copy(_rayHits[0].point);
        hitFound = true;
      }
    }
    if (!hitFound) {
      if (_raycaster.ray.intersectPlane(_floorPlane, _shockOriginWorld)) {
        _shockOriginWorld.x = Math.max(-3.5, Math.min(3.5, _shockOriginWorld.x));
        _shockOriginWorld.z = Math.max(-3.5, Math.min(3.5, _shockOriginWorld.z));
      } else {
        _shockOriginWorld.set(walkingLion.root.position.x, -0.5, walkingLion.root.position.z);
      }
    }

    shockActive = true;
    shockProgress = 0.001;
    roarAudio.triggerShockwave();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (disposed) return;
    if (isInteractiveUiTarget(e.target)) {
      pointerInsideCanvas = false;
      return;
    }
    pointerInsideCanvas = updatePointerNdc(e.clientX, e.clientY, _pointerNdc);
  };

  const onWindowPointerDown = (e: PointerEvent) => {
    if (disposed || isInteractiveUiTarget(e.target)) return;
    isCanvasPointerDown = true;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    pointerInsideCanvas = updatePointerNdc(e.clientX, e.clientY, _pointerNdc);
  };

  const onPointerUp = (e: PointerEvent) => {
    const wasDown = isCanvasPointerDown;
    isCanvasPointerDown = false;
    if (!wasDown || disposed || isInteractiveUiTarget(e.target)) return;
    if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) < 10) {
      triggerClickShockwave(e.clientX, e.clientY);
    }
  };

  const onPointerLeave = () => {
    pointerInsideCanvas = false;
    isCanvasPointerDown = false;
  };

  const onDeviceOrientation = (e: DeviceOrientationEvent) => {
    if (disposed) return;
    if (typeof e.gamma === 'number') {
      gyroTargetX = Math.max(-1, Math.min(1, e.gamma / 32));
    }
    if (typeof e.beta === 'number') {
      gyroTargetY = Math.max(-1, Math.min(1, (e.beta - 42) / 36));
    }
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onWindowPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('blur', onPointerLeave, { passive: true });
  window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });

  const onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  const handleResize = () => {
    if (disposed) return;
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    const pr = getPixelRatio();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.setPixelRatio(pr);
    if (composer) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
    }
    if (bloomPass) {
      bloomPass.resolution.set(Math.floor(w * 0.5), Math.floor(h * 0.5));
    }
  };
  window.addEventListener('resize', handleResize);

  function computeCameraChoreography(state: SequenceState, t: number, withSway = true): void {
    const edu = state.envWeights.education;
    const tech = state.envWeights.technology;
    const consult = state.envWeights.consulting;
    const finalW = state.envWeights.finalLogo;
    const heroW = Math.max(0, 1 - Math.min(1, edu + tech + consult + finalW));
    const reveal = state.lion.bodyReveal;

    const swayAmp = withSway ? 1 : 0;
    const swayX = Math.sin(t * 0.5) * 0.14 * (1 - finalW) * (0.15 + 0.85 * reveal) * swayAmp;
    const swayY = Math.cos(t * 0.38) * 0.05 * (1 - finalW) * (0.15 + 0.85 * reveal) * swayAmp;
    const isPortraitMobile = camera.aspect < 0.85;
    const narrowMul = isPortraitMobile ? 1.48 : camera.aspect < 1.15 ? 1.12 : 1.0;

    const paraPosX = parallaxX * 0.22 * (1 - finalW * 0.72) * swayAmp;
    const paraPosY = parallaxY * 0.14 * (1 - finalW * 0.72) * swayAmp;
    const paraLookX = parallaxX * 0.08 * (1 - finalW * 0.78) * swayAmp;
    const paraLookY = parallaxY * 0.05 * (1 - finalW * 0.78) * swayAmp;

    // Frame full-body 3D cyber-lion opposite side cards on desktop, and centered in upper half on portrait mobile
    const px = isPortraitMobile
      ? heroW * (swayX * 0.3) + (edu + tech + consult) * (swayX * 0.22) + paraPosX
      : heroW * (swayX * 0.45) +
        edu * (0.68 + swayX * 0.30) +
        tech * (-0.68 + swayX * 0.30) +
        consult * (0.64 + swayX * 0.30) +
        finalW * 0.0 +
        paraPosX;

    const leapTrack = Math.max(0, state.lion.posY) * (1 - state.lion.circuitMorph * 0.65);
    const roarPullback = state.lion.roarIntensity * 1.15 + state.lion.upwardLeap * 0.65 * (1 - state.lion.circuitMorph);

    const py =
      heroW * (0.50 - reveal * 0.24 + swayY) +
      (edu + tech + consult) * ((isPortraitMobile ? 0.24 : 0.27) + swayY) +
      finalW * (isPortraitMobile ? -0.14 : -0.06) +
      leapTrack * 0.54 +
      paraPosY;

    const pz =
      (heroW * (1.85 + reveal * 2.15) +
        edu * 4.40 +
        tech * 4.35 +
        consult * 4.38 +
        finalW * 4.65 +
        roarPullback) *
      narrowMul;

    _camTargetPos.set(px, py, pz);

    // Offset look-at horizontally away from alternating side cards on desktop, or downward on mobile so lion sits high
    const lx = isPortraitMobile
      ? paraLookX
      : heroW * 0 +
        edu * -0.96 +
        tech * 0.96 +
        consult * -0.92 +
        finalW * 0 +
        paraLookX;

    const ly =
      heroW * (0.50 - reveal * 0.36) +
      (edu + tech + consult) * (isPortraitMobile ? -0.68 : 0.13) +
      finalW * (isPortraitMobile ? -0.52 : -0.18) +
      leapTrack * 0.68 +
      paraLookY;

    const eyeAnchorZ = state.lion.posZ + 0.92 * (1 - reveal);
    const lz = eyeAnchorZ * (1 - finalW);
    _camTargetLook.set(lx, ly, lz);

    // Majestic frontal/subtle-3/4 angle showcases fierce face, crown halo & straight tall forelegs
    const leapTurn = Math.max(consult, state.lion.upwardLeap) * -0.26;
    walkingLion.root.rotation.y =
      (edu * -0.22 + tech * 0.22 + leapTurn) * (1 - state.lion.circuitMorph);

    lion.root.rotation.y =
      (edu * -0.12 + tech * 0.12 + consult * -0.10) * (1 - finalW);
  }

  function afterDraw(cb: () => void): void {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 65);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 65);
    }
  }

  function tick(): void {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!isPaused) {
      elapsed += dt;
      if (introProgress < 1) {
        introProgress = Math.min(1, introProgress + dt / 1.4);
      }
      if (shockActive) {
        shockProgress += dt / 1.15;
        if (shockProgress >= 1) {
          shockProgress = 0;
          shockActive = false;
        }
      }
    }

    dampedScroll = THREE.MathUtils.damp(dampedScroll, targetScroll, 9.5, dt);
    const state = computeSequenceState(introProgress, dampedScroll);
    const bloom = computeBloomState(state, elapsed, bloomEnabled);

    // Parallax tracking (smooth combination of pointer + mobile gyroscope)
    const rawParaX = Math.max(-1, Math.min(1, (pointerInsideCanvas ? _pointerNdc.x * 0.72 : 0) + gyroTargetX * 0.58));
    const rawParaY = Math.max(-1, Math.min(1, (pointerInsideCanvas ? _pointerNdc.y * 0.72 : 0) + gyroTargetY * 0.58));
    parallaxX = THREE.MathUtils.damp(parallaxX, rawParaX, 4.8, dt);
    parallaxY = THREE.MathUtils.damp(parallaxY, rawParaY, 4.8, dt);

    // Background shifts smoothly from deep dark void (eyes only) -> studio cobalt -> final logo royal blue
    _bgMixed.copy(_bgDarkEyes).lerp(_bgStudio, state.lion.bodyReveal);
    _bgMixed.lerp(_bgEdu, state.envWeights.education);
    _bgMixed.lerp(_bgTech, state.envWeights.technology);
    _bgMixed.lerp(_bgConsult, state.envWeights.consulting);
    _bgMixed.lerp(_bgFinal, state.envWeights.finalLogo);
    (scene.background as THREE.Color).copy(_bgMixed);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(_bgMixed);
      scene.fog.density = 0.042 * (1 - state.envWeights.finalLogo * 0.78);
    }

    let targetHover = 0;
    if (isCanvasPointerDown) {
      targetHover = 1;
    } else if (pointerInsideCanvas) {
      _raycaster.setFromCamera(_pointerNdc, camera);
      const walkTargets = walkingLion.getHoverTargets();
      if (walkTargets.length > 0 && state.lion.ashDissolve < 0.85) {
        walkingLion.root.updateMatrixWorld();
        _rayHits.length = 0;
        _raycaster.intersectObjects(walkTargets, false, _rayHits);
        if (_rayHits.length > 0) {
          targetHover = 1;
        }
      }
      if (targetHover === 0 && lion.root.visible && state.logoLock < 0.96) {
        lion.root.updateMatrixWorld();
        _rayHits.length = 0;
        _raycaster.intersectObject(lion.root, true, _rayHits);
        if (_rayHits.length > 0) {
          targetHover = 1;
        }
      }
    }

    hoverIntensity = THREE.MathUtils.damp(
      hoverIntensity,
      targetHover,
      targetHover > hoverIntensity ? 9.0 : 5.5,
      dt,
    );

    // Project pointer ray onto camera-facing plane through lion center for magnetic particle deflection
    const targetCursorActive = pointerInsideCanvas && !orbitEnabled && state.logoLock < 0.92 ? 1 : 0;
    if (targetCursorActive > 0.01) {
      camera.getWorldDirection(_camForward).negate();
      _lionWorldCenter.copy(walkingLion.root.position);
      _lionWorldCenter.y += 0.25;
      _cursorPlane.setFromNormalAndCoplanarPoint(_camForward, _lionWorldCenter);
      _raycaster.setFromCamera(_pointerNdc, camera);
      _raycaster.ray.intersectPlane(_cursorPlane, _cursorWorld);
    }
    cursorActive = THREE.MathUtils.damp(
      cursorActive,
      targetCursorActive,
      targetCursorActive > cursorActive ? 10.0 : 4.2,
      dt,
    );

    const rawScrollRate = Math.abs(dampedScroll - prevDampedScroll) / Math.max(0.008, dt);
    const catchupRate = Math.abs(targetScroll - dampedScroll) * 3.2;
    const rawScrollSpeed = Math.min(1.5, rawScrollRate * 1.45 + catchupRate);
    smoothedScrollSpeed = THREE.MathUtils.damp(
      smoothedScrollSpeed,
      rawScrollSpeed,
      rawScrollSpeed > smoothedScrollSpeed ? 14.0 : 5.2,
      dt,
    );
    prevDampedScroll = dampedScroll;

    if (!isPaused) {
      if (lastReportedPhase !== null && state.phase !== lastReportedPhase) {
        phaseScatterPulse = 1;
      }
      phaseScatterPulse = Math.max(0, phaseScatterPulse - dt * 1.45);
    } else {
      phaseScatterPulse = 0;
    }

    const targetScatter = computeNodeScatterIntensity({
      scrollSpeed: smoothedScrollSpeed,
      phasePulse: phaseScatterPulse,
      pounceArc: state.lion.pounceArc,
      upwardLeap: state.lion.upwardLeap,
      ashDissolve: state.lion.ashDissolve,
      logoLock: state.logoLock,
      isPaused,
    });
    scatterIntensity = THREE.MathUtils.damp(
      scatterIntensity,
      targetScatter,
      targetScatter > scatterIntensity ? 13.0 : 4.4,
      dt,
    );

    const introLaserPulse = computeIntroLaserPulse(introProgress, dampedScroll);
    const shockEnv = computeShockwaveEnvelope(shockProgress);
    const roarFx = computeRoarCinematicFx(state.lion.roarIntensity, shockEnv, isPaused);

    walkingLion.update(state, bloom, elapsed, dampedScroll, hoverIntensity, scatterIntensity, {
      cursorWorld: cursorActive > 0.01 ? _cursorWorld : null,
      cursorActive,
      shockProgress: shockActive ? shockProgress : 0,
      shockOriginWorld: shockActive ? _shockOriginWorld : null,
      introLaserPulse,
    });
    lion.update(state, bloom, elapsed, hoverIntensity);
    env.update(
      state,
      elapsed,
      shockActive ? shockProgress : 0,
      _shockOriginWorld.x,
      _shockOriginWorld.z,
      parallaxX,
      parallaxY,
    );

    roarAudio.updateAmbient(state, isPaused);

    if (!isPaused && state.lion.roarIntensity >= 0.45) {
      if (!wasRoaring) {
        roarAudio.triggerRoar();
        wasRoaring = true;
      }
    } else if (state.lion.roarIntensity < 0.2) {
      wasRoaring = false;
    }

    if (bloomPass) {
      bloomPass.enabled = bloom.enabled && bloom.strength > 0.01;
      bloomPass.strength = bloom.strength + hoverIntensity * 0.08 + shockEnv * 0.24;
      bloomPass.radius = bloom.radius + hoverIntensity * 0.02;
      bloomPass.threshold = Math.max(0.84, bloom.threshold - hoverIntensity * 0.02);
    }

    if (orbitEnabled) {
      controls.update();
    } else {
      computeCameraChoreography(state, elapsed, true);
      _baseCamPos.x = THREE.MathUtils.damp(_baseCamPos.x, _camTargetPos.x, 5.8, dt);
      _baseCamPos.y = THREE.MathUtils.damp(_baseCamPos.y, _camTargetPos.y, 5.8, dt);
      _baseCamPos.z = THREE.MathUtils.damp(_baseCamPos.z, _camTargetPos.z, 5.8, dt);
      _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _camTargetLook.x, 5.8, dt);
      _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _camTargetLook.y, 5.8, dt);
      _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _camTargetLook.z, 5.8, dt);

      const shakeX =
        roarFx.shakeAmp * (Math.sin(elapsed * 43.0) * 0.65 + Math.cos(elapsed * 29.0) * 0.35);
      const shakeY =
        roarFx.shakeAmp * (Math.cos(elapsed * 37.0) * 0.65 + Math.sin(elapsed * 51.0) * 0.35);

      camera.position.set(_baseCamPos.x + shakeX, _baseCamPos.y + shakeY, _baseCamPos.z);
      camera.lookAt(_currentLook);
    }

    // Project lion center into screen UV and compute motion blur velocity + radial chromatic aberration
    camera.updateMatrixWorld();
    _lionWorldCenter
      .copy(walkingLion.root.position)
      .addScaledVector(THREE.Object3D.DEFAULT_UP, 0.32);
    _currLionNdc.copy(_lionWorldCenter).project(camera);

    const frameScale = Math.min(2.0, (1 / 60) / Math.max(0.004, dt));
    const screenVelX = hasPrevNdc ? (_currLionNdc.x - _prevLionNdc.x) * 0.5 * frameScale : 0;
    const screenVelY = hasPrevNdc ? (_currLionNdc.y - _prevLionNdc.y) * 0.5 * frameScale : 0;
    _prevLionNdc.copy(_currLionNdc);
    hasPrevNdc = true;

    const motionBlurParams = computeMotionBlurParams({
      scrollSpeed: smoothedScrollSpeed,
      screenVelX,
      screenVelY,
      pounceArc: state.lion.pounceArc,
      upwardLeap: state.lion.upwardLeap,
      strideActive: state.lion.strideActive,
      logoLock: state.logoLock,
      isPaused,
    });
    if (motionBlurPass) {
      motionBlurPass.enabled = motionBlurParams.intensity > 0.01 || roarFx.chromaticAmount > 0.01;
      if (motionBlurPass.enabled) {
        motionBlurPass.setMotion(
          motionBlurParams,
          _currLionNdc.x * 0.5 + 0.5,
          _currLionNdc.y * 0.5 + 0.5,
          roarFx.chromaticAmount,
        );
      } else {
        motionBlurPass.resetHistory();
      }
    }

    // Project live 3D lion chest anchor to viewport % for the Spatial HUD SVG Connector
    if (options.callbacks?.onLionScreenAnchor) {
      walkingLion.getHudAnchorWorld(_hudAnchorWorld);
      _hudAnchorNdc.copy(_hudAnchorWorld).project(camera);
      const anchorVisible =
        _hudAnchorNdc.z < 1 && state.lion.bodyReveal > 0.2 && state.lion.ashDissolve < 0.72;
      const xPct = Math.max(10, Math.min(90, (_hudAnchorNdc.x * 0.5 + 0.5) * 100));
      const yPct = Math.max(14, Math.min(86, (1 - (_hudAnchorNdc.y * 0.5 + 0.5)) * 100));
      options.callbacks.onLionScreenAnchor(xPct, yPct, anchorVisible);
    }

    // Expose verifiable DOM state on the mount container
    const introDone = introProgress >= 0.98 || dampedScroll > 0.04;
    const finalReady = state.finalPageReveal >= 0.45;
    container.dataset.bloom = bloom.enabled ? 'on' : 'off';
    container.dataset.bloomStrength = (bloom.strength + hoverIntensity * 0.08).toFixed(2);
    container.dataset.motionBlur = motionBlurParams.intensity.toFixed(2);
    container.dataset.chromatic = roarFx.chromaticAmount.toFixed(2);
    container.dataset.shockwave = shockActive ? shockProgress.toFixed(2) : '0.00';
    container.dataset.footsteps = String(walkingLion.getFootstepCount());
    container.dataset.introLaser = introLaserPulse.toFixed(2);
    container.dataset.parallax = `${parallaxX.toFixed(2)},${parallaxY.toFixed(2)}`;
    container.dataset.nodeScatter = scatterIntensity.toFixed(2);
    container.dataset.hover = hoverIntensity.toFixed(2);
    container.dataset.hoverTarget = targetHover > 0.5 ? 'lion' : 'none';
    container.dataset.lionReveal = state.lion.bodyReveal.toFixed(2);
    container.dataset.eyeGlow = state.lion.eyeGlow.toFixed(2);
    container.dataset.roar = state.lion.roarIntensity.toFixed(2);
    container.dataset.ash = state.lion.ashDissolve.toFixed(2);
    container.dataset.morph = state.lion.circuitMorph.toFixed(2);
    container.dataset.orbit = orbitEnabled ? 'on' : 'off';
    container.dataset.camPos = `${camera.position.x.toFixed(2)},${camera.position.y.toFixed(2)},${camera.position.z.toFixed(2)}`;
    const activeTarget = orbitEnabled ? controls.target : _currentLook;
    container.dataset.camTarget = `${activeTarget.x.toFixed(2)},${activeTarget.y.toFixed(2)},${activeTarget.z.toFixed(2)}`;

    if (
      state.phase !== lastReportedPhase ||
      introDone !== lastReportedIntroDone ||
      finalReady !== lastReportedFinalReady
    ) {
      if (lastReportedPhase !== null && state.phase !== lastReportedPhase && !isPaused) {
        roarAudio.triggerSequenceChirp(state.phase);
      }
      lastReportedPhase = state.phase;
      lastReportedIntroDone = introDone;
      lastReportedFinalReady = finalReady;
      container.dataset.phase = state.phase;
      container.dataset.introDone = introDone ? 'true' : 'false';
      container.dataset.finalReady = finalReady ? 'true' : 'false';
      options.callbacks?.onPhaseChange?.(state.phase, state.phaseLabel, introDone, finalReady);
    }

    if (isSoftwareGl || !composer) {
      renderer.render(scene, camera);
    } else {
      composer.render();
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  // Kick off render loop
  if (isSoftwareGl) {
    afterDraw(tick);
  } else {
    frameId = requestAnimationFrame(tick);
  }

  return {
    setScrollProgress: (progress: number) => {
      targetScroll = Math.max(0, Math.min(1, progress));
    },
    setFinishPreset: (preset: FinishPreset) => {
      applyFinishPreset(lionMaterials, preset, isSoftwareGl);
    },
    setBloomEnabled: (enabled: boolean) => {
      bloomEnabled = enabled;
    },
    setSoundEnabled: (enabled: boolean) => {
      roarAudio.setEnabled(enabled);
    },
    setOrbitEnabled: (enabled: boolean) => {
      orbitEnabled = enabled;
      controls.enabled = enabled;
      if (enabled) {
        controls.target.copy(_currentLook);
        controls.update();
      }
    },
    setPaused: (paused: boolean) => {
      isPaused = paused;
    },
    replayIntro: () => {
      introProgress = 0;
      targetScroll = 0;
      dampedScroll = 0;
      prevDampedScroll = 0;
      smoothedScrollSpeed = 0;
      phaseScatterPulse = 0;
      scatterIntensity = 0;
      shockActive = false;
      shockProgress = 0;
      hasPrevNdc = false;
      motionBlurPass?.resetHistory();
      wasRoaring = false;
      orbitEnabled = false;
      controls.enabled = false;
    },
    skipIntro: () => {
      introProgress = 1;
    },
    resetCamera: () => {
      const state = computeSequenceState(introProgress, dampedScroll);
      computeCameraChoreography(state, 0, false);

      const prevDamping = controls.enableDamping;
      controls.enableDamping = false;
      _baseCamPos.copy(_camTargetPos);
      camera.position.copy(_camTargetPos);
      _currentLook.copy(_camTargetLook);
      controls.target.copy(_camTargetLook);
      camera.lookAt(_currentLook);
      controls.update();
      controls.enableDamping = prevDamping;

      hasPrevNdc = false;
      motionBlurPass?.resetHistory();
      container.dataset.camPos = `${camera.position.x.toFixed(2)},${camera.position.y.toFixed(2)},${camera.position.z.toFixed(2)}`;
      container.dataset.camTarget = `${controls.target.x.toFixed(2)},${controls.target.y.toFixed(2)},${controls.target.z.toFixed(2)}`;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onWindowPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('wheel', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      roarAudio.dispose();
      controls.dispose();
      walkingLion.dispose();
      lion.dispose();
      env.dispose();
      lionMaterials.dispose();
      if (motionBlurPass) motionBlurPass.dispose();
      if (composer) composer.dispose();
      if (renderTarget) renderTarget.dispose();
      if (scene.environment) scene.environment.dispose();
      renderer.dispose();
      container.innerHTML = '';
    },
  };
}
