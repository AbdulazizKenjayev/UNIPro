import * as THREE from 'three';
import type { LionMaterialSet } from './materials';
import {
  computeQuadrupedGait,
  sampleUniProLogoPoints,
  smoothstep,
  type BloomState,
  type SequenceState,
} from './uniproBlueprint';

function createSoftFloorPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(204, 240, 255, 0.78)');
  grad.addColorStop(0.52, 'rgba(56, 189, 248, 0.28)');
  grad.addColorStop(0.82, 'rgba(14, 165, 233, 0.06)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadialRingTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;

  const grad = ctx.createRadialGradient(half, half, half * 0.80, half, half, half * 0.99);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(0.45, 'rgba(14, 165, 233, 0.22)');
  grad.addColorStop(0.75, 'rgba(125, 211, 252, 0.75)');
  grad.addColorStop(0.92, 'rgba(14, 165, 233, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEyeSlitTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;

  // Tight, piercing icy-white almond predator core with crisp cyan aura (zero oversized fuzz)
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half * 0.92);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.18, 'rgba(224, 244, 255, 0.92)');
  grad.addColorStop(0.38, 'rgba(56, 189, 248, 0.42)');
  grad.addColorStop(0.68, 'rgba(14, 165, 233, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(half, half);
  ctx.fillStyle = 'rgba(255, 255, 255, 1)';
  ctx.beginPath();
  ctx.moveTo(-half * 0.42, 0);
  ctx.quadraticCurveTo(0, -half * 0.18, half * 0.42, 0);
  ctx.quadraticCurveTo(0, half * 0.18, -half * 0.42, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface LoftRing {
  z: number;
  yOffset: number;
  rx: number;
  ryTop: number;
  ryBot: number;
  ridge?: number;
}

function catmullRom1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Builds a muscular, staggered geodesic-triangulated feline loft via Catmull-Rom interpolation
 * across control cross-sections. Odd rings stagger by half a radial step so WireframeGeometry forms
 * organic triangular constellation facets (not rectangular CAD rings).
 */
function buildLoftedGeo(
  controlRings: LoftRing[],
  radialSegs = 20,
  subSteps = 2,
  wobbleAmp = 0.008,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  if (subSteps <= 1 || controlRings.length < 3) {
    rings.push(...controlRings);
  } else {
    for (let i = 0; i < controlRings.length - 1; i++) {
      const r0 = controlRings[Math.max(0, i - 1)];
      const r1 = controlRings[i];
      const r2 = controlRings[i + 1];
      const r3 = controlRings[Math.min(controlRings.length - 1, i + 2)];
      const steps = i === controlRings.length - 2 ? subSteps + 1 : subSteps;
      for (let s = 0; s < steps; s++) {
        const u = i === controlRings.length - 2 && s === subSteps ? 1 : s / subSteps;
        rings.push({
          z: catmullRom1D(r0.z, r1.z, r2.z, r3.z, u),
          yOffset: catmullRom1D(r0.yOffset, r1.yOffset, r2.yOffset, r3.yOffset, u),
          rx: Math.max(0.002, catmullRom1D(r0.rx, r1.rx, r2.rx, r3.rx, u)),
          ryTop: Math.max(0.002, catmullRom1D(r0.ryTop, r1.ryTop, r2.ryTop, r3.ryTop, u)),
          ryBot: Math.max(0.002, catmullRom1D(r0.ryBot, r1.ryBot, r2.ryBot, r3.ryBot, u)),
          ridge: catmullRom1D(r0.ridge ?? 0, r1.ridge ?? 0, r2.ridge ?? 0, r3.ridge ?? 0, u),
        });
      }
    }
  }

  const positions: number[] = [];
  const indices: number[] = [];
  const halfStep = Math.PI / radialSegs;

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const stagger = (r % 2) * halfStep;
    const interior = r > 0 && r < rings.length - 1 ? 1 : 0;
    for (let s = 0; s < radialSegs; s++) {
      // Deterministic organic angle/axial wobble creates constellation triangles instead of parallel rings
      const hash = Math.sin((r * 73.13 + s * 37.71) * 1.37);
      const a = (s / radialSegs) * Math.PI * 2 + stagger + interior * hash * (halfStep * 0.34);
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const ry = sinA >= 0 ? ring.ryTop : ring.ryBot;
      const spineRidge = ring.ridge && sinA > 0.65 ? (sinA - 0.65) * ring.ridge : 0;
      const zWobble = interior * Math.cos(r * 19.7 + s * 43.3) * wobbleAmp;
      positions.push(
        cosA * ring.rx,
        ring.yOffset + sinA * ry + spineRidge,
        ring.z + zWobble,
      );
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * radialSegs;
    const rowB = (r + 1) * radialSegs;
    const oddRow = r % 2 === 1;
    for (let s = 0; s < radialSegs; s++) {
      const sNext = (s + 1) % radialSegs;
      const a = rowA + s;
      const b = rowA + sNext;
      const c = rowB + s;
      const d = rowB + sNext;
      if (oddRow) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, c, d, a, d, b);
      }
    }
  }

  // Cap front and back ends cleanly
  const backCenterIdx = positions.length / 3;
  positions.push(0, rings[0].yOffset, rings[0].z);
  const frontCenterIdx = positions.length / 3;
  const last = rings[rings.length - 1];
  positions.push(0, last.yOffset, last.z);

  for (let s = 0; s < radialSegs; s++) {
    const sNext = (s + 1) % radialSegs;
    indices.push(backCenterIdx, sNext, s);
    const fRow = (rings.length - 1) * radialSegs;
    indices.push(frontCenterIdx, fRow + s, fRow + sNext);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a smooth geodesic mesh for anatomical parts (brows, cheeks, ears, arched paws, toes).
 */
function buildSculptedGeo(
  radius: number,
  detail: number,
  deform: (x: number, y: number, z: number) => [number, number, number],
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [nx, ny, nz] = deform(pos.getX(i), pos.getY(i), pos.getZ(i));
    pos.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

const NODE_VERTEX_SHADER = /* glsl */ `
  attribute float aNodeSize;
  attribute vec3 aAshDrift;
  uniform float uPixelRatio;
  uniform float uNodeScale;
  uniform float uAsh;
  uniform float uScatter;
  uniform float uTime;
  uniform vec3 uCursorLocal;
  uniform float uCursorStrength;
  uniform vec3 uShockLocal;
  uniform float uShockProg;
  varying float vStrength;
  varying float vAsh;
  varying float vScatter;

  void main() {
    vec3 p = position;
    float nodeHash = fract(abs(aAshDrift.x * 13.7 + aAshDrift.y * 7.3 + aAshDrift.z * 19.1));
    float scatterAmt = 0.0;
    if (uScatter > 0.005) {
      float localWave = sin(uTime * 10.5 + nodeHash * 6.28318);
      scatterAmt = uScatter * (0.28 + 0.72 * abs(localWave));
      vec3 radialOut = normalize(p + vec3(0.001, 0.001, 0.001));
      vec3 digitalStep = vec3(
        aAshDrift.x * 0.22 + sign(aAshDrift.x + 0.001) * 0.04,
        (aAshDrift.y - 0.5) * 0.18 + localWave * 0.032,
        -0.24 - nodeHash * 0.20
      );
      p += (radialOut * 0.10 + digitalStep) * scatterAmt;
    }

    if (uCursorStrength > 0.005) {
      vec3 diff = p - uCursorLocal;
      float dCur = length(diff);
      float push = exp(-dCur * dCur * 5.2) * uCursorStrength;
      if (dCur > 0.001) {
        p += (diff / dCur) * push * 0.16;
      }
      scatterAmt = max(scatterAmt, push * 0.75);
    }

    if (uShockProg > 0.005 && uShockProg < 0.995) {
      vec3 sDiff = p - uShockLocal;
      float sDist = length(sDiff);
      float sWaveR = uShockProg * 3.4;
      float sBand = exp(-pow((sDist - sWaveR) * 3.2, 2.0)) * (1.0 - uShockProg);
      if (sDist > 0.001) {
        p += (sDiff / sDist) * sBand * 0.14;
      }
      scatterAmt = max(scatterAmt, sBand);
    }

    float ashT = clamp((uAsh - aAshDrift.z * 0.25) / 0.75, 0.0, 1.0);
    if (ashT > 0.001) {
      float swirl = uTime * 3.2 + aAshDrift.x * 12.0;
      p += vec3(
        aAshDrift.x * ashT * 1.15 + sin(swirl) * ashT * 0.24,
        (0.45 + abs(aAshDrift.y) * 1.1) * pow(ashT, 1.15),
        (aAshDrift.z - 0.35) * ashT * 1.25 + cos(swirl * 0.8) * ashT * 0.22
      );
    }
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    vStrength = aNodeSize;
    vAsh = ashT;
    vScatter = clamp(scatterAmt, 0.0, 1.0);
    float ashSize = mix(1.0, 0.75, ashT);
    float scatterSize = 1.0 + vScatter * 0.42;
    float basePt = aNodeSize * ashSize * scatterSize * uNodeScale * uPixelRatio * (350.0 / max(0.5, -mvPos.z));
    gl_PointSize = clamp(basePt, 2.0, 26.0);
  }
`;

const NODE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vStrength;
  varying float vAsh;
  varying float vScatter;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * d * 12.0);
    float halo = exp(-d * d * 3.0) * 0.58;
    float rayX = exp(-abs(uv.y) * 22.0) * exp(-abs(uv.x) * 3.4);
    float rayY = exp(-abs(uv.x) * 22.0) * exp(-abs(uv.y) * 3.4);
    float flare = step(0.68, vStrength) * (rayX + rayY) * 0.78 * (1.0 - vAsh);

    float ashFade = 1.0 - smoothstep(0.45, 1.0, vAsh);
    float alpha = (core * 1.15 + halo + flare) * (uOpacity + vScatter * 0.22) * ashFade * smoothstep(1.0, 0.72, d);
    if (alpha < 0.015) discard;
    vec3 liveCol = mix(uColor, vec3(1.15, 1.75, 2.35), core * 0.80);
    liveCol = mix(liveCol, vec3(0.72, 1.62, 2.55), vScatter * 0.65);
    vec3 ashCol = vec3(0.42, 0.58, 0.74);
    vec3 col = mix(liveCol, ashCol, smoothstep(0.15, 0.85, vAsh));
    gl_FragColor = vec4(col, alpha);
  }
`;

const NODE_TRAIL_VERTEX_SHADER = /* glsl */ `
  attribute float aNodeSize;
  attribute vec3 aAshDrift;
  uniform float uPixelRatio;
  uniform float uNodeScale;
  uniform float uScatter;
  uniform float uTime;
  varying float vTrailAlpha;
  varying float vMix;

  void main() {
    float nodeHash = fract(abs(aAshDrift.x * 17.3 + aAshDrift.y * 11.7 + aAshDrift.z * 23.9));
    float life = fract(nodeHash + uTime * 2.4);
    float env = sin(life * 3.14159);

    vec3 p = position;
    vec3 radialOut = normalize(p + vec3(0.001, 0.001, 0.001));
    p += radialOut * (0.08 + life * 0.22) * uScatter;
    p.x += aAshDrift.x * (0.12 + life * 0.28) * uScatter;
    p.y += (aAshDrift.y - 0.35) * (0.10 + life * 0.24) * uScatter;
    p.z -= (0.12 + life * 0.68) * uScatter;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    vTrailAlpha = env * uScatter * (0.55 + 0.45 * aNodeSize);
    vMix = 1.0 - life;
    float pt = (0.52 + aNodeSize * 0.62) * (1.1 - life * 0.45) * uNodeScale * uPixelRatio * (340.0 / max(0.5, -mvPos.z));
    gl_PointSize = clamp(pt, 0.0, 18.0) * step(0.02, vTrailAlpha);
  }
`;

const NODE_TRAIL_FRAGMENT_SHADER = /* glsl */ `
  varying float vTrailAlpha;
  varying float vMix;

  void main() {
    if (vTrailAlpha <= 0.02) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 13.0);
    float halo = exp(-d * d * 3.5) * 0.48;
    float a = (core + halo) * vTrailAlpha * smoothstep(1.0, 0.72, d);
    if (a < 0.015) discard;
    vec3 cyan = vec3(0.14, 0.76, 1.55);
    vec3 ice = vec3(0.82, 1.55, 2.35);
    gl_FragColor = vec4(mix(cyan, ice, vMix * 0.65 + core * 0.35), a);
  }
`;

const ROAR_LOGO_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aTargetPos;
  attribute vec3 aSeed;
  uniform vec3 uMouthPos;
  uniform vec3 uRoarDir;
  uniform float uTime;
  uniform float uBreath;
  uniform float uMorph;
  uniform float uLogoLock;
  uniform float uLeapCarryY;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vMix;

  void main() {
    float stagger = aSeed.x * 0.24;
    float launch = smoothstep(stagger * 0.45, 0.42 + stagger * 0.58, uBreath);
    float converge = smoothstep(stagger * 0.55, 0.55 + stagger * 0.45, uMorph);

    vec3 sideAxis = normalize(cross(uRoarDir, vec3(0.0, 1.0, 0.0)) + vec3(0.001, 0.0, 0.0));
    vec3 upAxis = normalize(cross(sideAxis, uRoarDir));

    float theta = aSeed.y * 6.28318 + uTime * 3.8 * (1.0 - converge * 0.85);
    float coneDist = (0.20 + aSeed.z * 1.35) * launch;
    float coneSpread = (0.05 + coneDist * 0.28);

    vec3 mouthScatter = uMouthPos + sideAxis * ((aSeed.y - 0.5) * 0.12) + upAxis * ((aSeed.z - 0.5) * 0.10);
    vec3 streamPos = mouthScatter
      + uRoarDir * coneDist
      + sideAxis * (cos(theta) * coneSpread)
      + upAxis * (sin(theta) * coneSpread + coneDist * 0.10);

    vec3 target = vec3(aTargetPos.x, aTargetPos.y + uLeapCarryY, aTargetPos.z);
    // Multi-arm swirling cosmic vortex funnel before particles snap cleanly onto the official UniPro emblem
    float vortexSpin = uMorph * 7.8 + aSeed.x * 6.28318 + aSeed.y * 3.14159;
    float vortexFunnel = sin(converge * 3.14159) * (0.48 + aSeed.z * 0.34) * (1.0 - pow(converge, 1.6));
    vec3 p = mix(streamPos, target, smoothstep(0.0, 1.0, converge));
    p.x += cos(vortexSpin) * vortexFunnel;
    p.y += sin(vortexSpin) * vortexFunnel * 0.72;
    p.z += sin(vortexSpin * 0.5 + aSeed.z * 4.0) * vortexFunnel * 0.38;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float endFade = 1.0 - smoothstep(0.45, 0.96, uLogoLock);
    vAlpha = launch * uBreath * endFade;
    vMix = converge * 0.6 + aSeed.z * 0.4;

    float pt = (0.045 + aSeed.y * 0.052) * (1.15 - converge * 0.25);
    gl_PointSize = clamp(pt * uPixelRatio * (340.0 / max(0.5, -mvPos.z)), 0.0, 18.0) * step(0.02, vAlpha);
  }
`;

const ROAR_LOGO_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vMix;

  void main() {
    if (vAlpha <= 0.015) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float core = exp(-d * d * 11.0);
    float halo = exp(-d * d * 3.2) * 0.55;
    float a = (core + halo) * vAlpha * smoothstep(1.0, 0.72, d);
    if (a < 0.02) discard;
    vec3 cyan = vec3(0.08, 0.64, 1.25);
    vec3 ice = vec3(0.75, 1.32, 1.85);
    gl_FragColor = vec4(mix(cyan, ice, vMix * 0.6 + core * 0.4), a);
  }
`;

const MANE_RIBBON_VERTEX_SHADER = /* glsl */ `
  attribute float aAlong;
  attribute float aCross;
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uRoar;
  uniform float uMorph;
  uniform vec3 uCursorLocal;
  uniform float uCursorStrength;
  varying float vAlong;
  varying float vCross;
  varying float vPulse;

  void main() {
    vAlong = aAlong;
    vCross = aCross;
    vec3 p = position;

    float wavePhase = uTime * (2.2 + uSpeed * 3.0) - aAlong * 4.4 + aSeed.x * 6.2831;
    float swayAmp = pow(aAlong, 1.30) * (0.032 + uSpeed * 0.048 + uRoar * 0.075);
    p.x += sin(wavePhase) * swayAmp * (0.65 + aSeed.y * 0.55);
    p.y += cos(wavePhase * 0.85 + aSeed.z * 3.14) * swayAmp * 0.60 + pow(aAlong, 1.45) * uRoar * 0.06;
    p.z -= aAlong * (uSpeed * 0.20 + uMorph * 0.36);

    if (uCursorStrength > 0.005) {
      vec3 cDiff = p - uCursorLocal;
      float cDist = length(cDiff);
      float push = exp(-cDist * cDist * 4.2) * uCursorStrength * (0.15 + aAlong * 0.85);
      if (cDist > 0.001) {
        p += (cDiff / cDist) * push * 0.22;
      }
    }

    vPulse = 0.62 + 0.38 * sin(uTime * 3.4 - aAlong * 6.4 + aSeed.x * 11.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const MANE_RIBBON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vAlong;
  varying float vCross;
  varying float vPulse;

  void main() {
    float edgeFade = exp(-vCross * vCross * 4.8);
    float innerVein = exp(-vCross * vCross * 22.0);
    float lenFade = smoothstep(0.0, 0.05, vAlong) * (1.0 - smoothstep(0.58, 1.0, vAlong));
    float alpha = (edgeFade * 0.22 + innerVein * 0.38) * lenFade * uOpacity * (0.72 + 0.28 * vPulse);
    if (alpha < 0.01) discard;
    vec3 cyanCore = vec3(0.42, 0.92, 1.32);
    vec3 col = mix(uColorA, uColorB, innerVein * 0.55 + (1.0 - vAlong) * 0.35);
    float sheen = smoothstep(0.10, 0.36, vAlong) * (1.0 - smoothstep(0.42, 0.84, vAlong));
    col = mix(col, cyanCore, innerVein * (0.28 + sheen * 0.42));
    gl_FragColor = vec4(col, alpha);
  }
`;

const MANE_VERTEX_SHADER = /* glsl */ `
  attribute float aAlong;
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uRoar;
  uniform float uMorph;
  uniform vec3 uCursorLocal;
  uniform float uCursorStrength;
  varying float vAlong;
  varying float vPulse;

  void main() {
    vAlong = aAlong;
    vec3 p = position;

    float wavePhase = uTime * (2.3 + uSpeed * 3.0) - aAlong * 4.4 + aSeed.x * 6.2831;
    float swayAmp = pow(aAlong, 1.30) * (0.036 + uSpeed * 0.052 + uRoar * 0.08);
    p.x += sin(wavePhase) * swayAmp * (0.6 + aSeed.y * 0.6);
    p.y += cos(wavePhase * 0.85 + aSeed.z * 3.14) * swayAmp * 0.62 + pow(aAlong, 1.45) * uRoar * 0.07;
    p.z -= aAlong * (uSpeed * 0.21 + uMorph * 0.38);

    if (uCursorStrength > 0.005) {
      vec3 cDiff = p - uCursorLocal;
      float cDist = length(cDiff);
      float push = exp(-cDist * cDist * 4.2) * uCursorStrength * (0.15 + aAlong * 0.85);
      if (cDist > 0.001) {
        p += (cDiff / cDist) * push * 0.24;
      }
    }

    vPulse = 0.62 + 0.38 * sin(uTime * 3.6 - aAlong * 6.8 + aSeed.x * 12.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const MANE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vAlong;
  varying float vPulse;

  void main() {
    float fade = (1.0 - smoothstep(0.62, 1.0, vAlong)) * smoothstep(0.0, 0.04, vAlong);
    vec3 col = mix(uColorA, uColorB, vPulse * 0.45 + (1.0 - vAlong) * 0.45);
    float alpha = fade * uOpacity * (0.62 + 0.38 * vPulse);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const BODY_FIBER_VERTEX_SHADER = /* glsl */ `
  attribute float aAlong;
  attribute float aSeed;
  uniform float uTime;
  uniform float uSpeed;
  varying float vAlong;
  varying float vPulse;

  void main() {
    vAlong = aAlong;
    float wave = sin(uTime * (2.8 + uSpeed * 3.0) - aAlong * 10.0 + aSeed * 12.566);
    vPulse = smoothstep(0.25, 0.98, 0.5 + 0.5 * wave);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BODY_FIBER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  uniform float uHover;
  varying float vAlong;
  varying float vPulse;

  void main() {
    vec3 deepCyan = vec3(0.10, 0.52, 1.18);
    vec3 iceWhite = vec3(0.62, 1.18, 1.68);
    vec3 col = mix(deepCyan, iceWhite, vPulse * 0.78 + uHover * 0.08) * (1.0 + uHover * 0.18);
    float alpha = (0.30 + vPulse * 0.65) * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const TRAIL_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute vec3 aSeed;
  attribute float aMode; // 0 = swirling orbital stardust around lion, 1 = streaming mane/stride wake sparks
  uniform float uTime;
  uniform float uReveal;
  uniform float uStride;
  uniform float uRoar;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform vec3 uCursorRoot;
  uniform float uCursorStrength;

  varying float vAlpha;
  varying float vMix;

  void main() {
    vec3 p = position;
    float env = 1.0;

    if (aMode < 0.5) {
      float orbitSpeed = 0.48 + uStride * 0.55 + aSeed.y * 0.38;
      float theta = uTime * orbitSpeed + aSeed.x * 6.28318;
      float rXY = length(position.xy);
      float baseAngle = atan(position.y - 0.16, position.x);
      float curAngle = baseAngle + theta * (aSeed.z > 0.5 ? 1.0 : -1.0);
      float radialBreath = 1.0 + sin(uTime * 1.8 + aSeed.x * 9.0) * 0.07 + uRoar * 0.25;
      p.x = cos(curAngle) * rXY * radialBreath;
      p.y = 0.16 + sin(curAngle) * rXY * 0.92 * radialBreath;
      p.z = position.z + sin(theta * 0.7 + aSeed.y * 6.28) * 0.16 - uStride * 0.12 * fract(aSeed.x + uTime * 0.25);
      env = 0.58 + 0.42 * sin(uTime * 2.8 + aSeed.x * 15.0);
    } else {
      float life = fract(aSeed.x + uTime * (0.34 + uStride * 0.55));
      float driftDist = life * (0.45 + uStride * 1.10 + uRoar * 0.75);
      p.z -= driftDist;
      p.y += sin(life * 4.5 + aSeed.y * 6.28) * 0.08 + life * (0.14 + aSeed.z * 0.16);
      p.x += cos(life * 3.8 + aSeed.z * 6.28) * (0.06 + life * 0.10) * (aSeed.y > 0.5 ? 1.0 : -1.0);
      env = sin(life * 3.14159);
    }

    vec3 radial = normalize(vec3(p.x, p.y - 0.15, p.z) + vec3(0.001));
    p += radial * (uRoar * 0.22 + uMorph * 0.45);

    if (uCursorStrength > 0.005) {
      vec3 cDiff = p - uCursorRoot;
      float cDist = length(cDiff);
      float push = exp(-cDist * cDist * 2.8) * uCursorStrength;
      if (cDist > 0.001) {
        p += (cDiff / cDist) * push * 0.34;
      }
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float walkBoost = mix(0.82 + 0.18 * uStride, 0.22 + 0.85 * uStride, aMode);
    vAlpha = env * uReveal * walkBoost * (1.0 - smoothstep(0.58, 0.98, uMorph));
    vMix = aSeed.y * 0.65 + (1.0 - env) * 0.35;

    float ptSize = aSize * (0.72 + 0.42 * env) * (1.0 + uStride * 0.18 + uRoar * 0.20);
    gl_PointSize = clamp(ptSize * uPixelRatio * (300.0 / max(0.5, -mvPos.z)), 0.0, 12.0) * step(0.01, vAlpha);
  }
`;

const TRAIL_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vMix;

  void main() {
    if (vAlpha <= 0.01) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * d * 16.0);
    float halo = exp(-d * d * 4.2) * 0.36;
    float rayX = exp(-abs(uv.y) * 22.0) * exp(-abs(uv.x) * 4.0);
    float rayY = exp(-abs(uv.x) * 22.0) * exp(-abs(uv.y) * 4.0);
    float flare = step(0.74, vMix) * (rayX + rayY) * 0.48;
    float a = (core * 0.95 + halo + flare) * vAlpha * smoothstep(1.0, 0.72, d) * 0.82;
    if (a < 0.02) discard;

    vec3 deepCyan = vec3(0.06, 0.48, 1.12);
    vec3 iceCyan = vec3(0.52, 1.05, 1.48);
    vec3 col = mix(deepCyan, iceCyan, vMix * 0.55 + core * 0.45);
    gl_FragColor = vec4(col, a);
  }
`;

interface CyberLimbRig {
  upperPivot: THREE.Group;
  midPivot: THREE.Group;
  anklePivot: THREE.Group;
}

export interface WalkingLionUpdateExtras {
  cursorWorld?: THREE.Vector3 | null;
  cursorActive?: number;
  shockProgress?: number;
  shockOriginWorld?: THREE.Vector3 | null;
  introLaserPulse?: number;
}

export interface WalkingLionController {
  root: THREE.Group;
  roarLogoRoot: THREE.Group;
  floorFxRoot: THREE.Group;
  getHoverTargets: () => THREE.Object3D[];
  getHudAnchorWorld: (out: THREE.Vector3) => void;
  getFootstepCount: () => number;
  update: (
    state: SequenceState,
    bloom: BloomState,
    elapsed: number,
    scrollProgress: number,
    hoverIntensity?: number,
    scatterIntensity?: number,
    extras?: WalkingLionUpdateExtras,
  ) => void;
  dispose: () => void;
}

export function createWalkingLion(materials: LionMaterialSet): WalkingLionController {
  const root = new THREE.Group();
  root.name = 'UniProHoloLion3D';

  const roarLogoRoot = new THREE.Group();
  roarLogoRoot.name = 'UniProRoarToLogoParticles';

  const floorFxRoot = new THREE.Group();
  floorFxRoot.name = 'UniProFootstepRipples';

  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const poolTex = createSoftFloorPoolTexture();
  const eyeTex = createEyeSlitTexture();
  const ringTex = createRadialRingTexture();
  textures.push(poolTex, eyeTex, ringTex);

  // ── SHARED DEEP ABYSSAL SAPPHIRE FRESNEL CORE + HOLOGRAPHIC SCANLINE SWEEP ──
  const holoCoreMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldP = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldP.xyz;
        vec4 mv = viewMatrix * worldP;
        vNormalV = normalize(normalMatrix * normal);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uHover;
      uniform float uTime;
      uniform vec3 uCursorWorld;
      uniform float uCursorActive;
      uniform float uScanY;
      uniform float uScanStrength;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      void main() {
        vec3 n = normalize(vNormalV);
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - abs(dot(n, v)), 2.25);
        vec3 deepSapphire = vec3(0.008, 0.042, 0.132);
        vec3 rimCobalt = vec3(0.055, 0.35, 0.90) * (1.0 + uHover * 0.16);
        vec3 rimCyan = vec3(0.24, 0.76, 1.32) * (1.0 + uHover * 0.22);
        vec3 col = mix(deepSapphire, rimCobalt, fresnel * 0.80);
        col = mix(col, rimCyan, pow(fresnel, 2.3) * (0.56 + uHover * 0.10));

        // Subtle localized bioluminescent shimmer tracking pointer proximity
        vec3 dCur = vWorldPos - uCursorWorld;
        float curProx = exp(-dot(dCur, dCur) * 3.8) * uCursorActive * (0.25 + 0.75 * uHover);
        float shimmer = 0.82 + 0.18 * sin(uTime * 3.6 + vWorldPos.y * 8.0);
        col += vec3(0.14, 0.74, 1.28) * curProx * (0.24 + 0.45 * fresnel) * shimmer;

        // Holographic vertical laser scanline sweep across the lion body
        float scanBand = exp(-pow((vWorldPos.y - uScanY) * 16.0, 2.0)) * uScanStrength;
        col += vec3(0.24, 0.92, 1.65) * scanBand;

        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    uniforms: {
      uOpacity: { value: 0.88 },
      uHover: { value: 0 },
      uTime: { value: 0 },
      uCursorWorld: { value: new THREE.Vector3() },
      uCursorActive: { value: 0 },
      uScanY: { value: 0.2 },
      uScanStrength: { value: 0 },
    },
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const holoEdgeMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.16, 0.72, 1.48),
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const holoSubWireMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.12, 0.56, 1.24),
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const noseOutlineMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.42, 1.05, 1.75),
    transparent: true,
    opacity: 0.84,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const holoNodeBodyMat = new THREE.ShaderMaterial({
    vertexShader: NODE_VERTEX_SHADER,
    fragmentShader: NODE_FRAGMENT_SHADER,
    uniforms: {
      uPixelRatio: { value: 1 },
      uNodeScale: { value: 0.042 },
      uOpacity: { value: 0.92 },
      uAsh: { value: 0 },
      uScatter: { value: 0 },
      uTime: { value: 0 },
      uCursorLocal: { value: new THREE.Vector3() },
      uCursorStrength: { value: 0 },
      uShockLocal: { value: new THREE.Vector3() },
      uShockProg: { value: 0 },
      uColor: { value: new THREE.Color(0.24, 0.88, 1.65) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const holoNodeHeadMat = new THREE.ShaderMaterial({
    vertexShader: NODE_VERTEX_SHADER,
    fragmentShader: NODE_FRAGMENT_SHADER,
    uniforms: {
      uPixelRatio: { value: 1 },
      uNodeScale: { value: 0.023 },
      uOpacity: { value: 0.84 },
      uAsh: { value: 0 },
      uScatter: { value: 0 },
      uTime: { value: 0 },
      uCursorLocal: { value: new THREE.Vector3() },
      uCursorStrength: { value: 0 },
      uShockLocal: { value: new THREE.Vector3() },
      uShockProg: { value: 0 },
      uColor: { value: new THREE.Color(0.30, 0.95, 1.72) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const holoNodeTrailBodyMat = new THREE.ShaderMaterial({
    vertexShader: NODE_TRAIL_VERTEX_SHADER,
    fragmentShader: NODE_TRAIL_FRAGMENT_SHADER,
    uniforms: {
      uPixelRatio: { value: 1 },
      uNodeScale: { value: 0.040 },
      uScatter: { value: 0 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const holoNodeTrailHeadMat = new THREE.ShaderMaterial({
    vertexShader: NODE_TRAIL_VERTEX_SHADER,
    fragmentShader: NODE_TRAIL_FRAGMENT_SHADER,
    uniforms: {
      uPixelRatio: { value: 1 },
      uNodeScale: { value: 0.024 },
      uScatter: { value: 0 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const whiskerMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(0.26, 0.78, 1.35),
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const palateDarkMat = new THREE.MeshBasicMaterial({
    color: 0x010614,
    transparent: true,
    opacity: 0.96,
    side: THREE.FrontSide,
  });

  const fangMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.85, 1.24, 1.65),
    transparent: true,
    opacity: 1,
    toneMapped: false,
  });

  const eyeCoreMat = new THREE.MeshBasicMaterial({
    map: eyeTex,
    color: new THREE.Color(0.68, 1.85, 2.55),
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const eyeFlareMat = new THREE.MeshBasicMaterial({
    map: eyeTex,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const pawGlowMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    color: new THREE.Color(0.26, 0.82, 1.48),
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const roarMouthGlowMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    color: new THREE.Color(0.28, 1.18, 1.95),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  localMaterials.push(
    holoCoreMat,
    holoEdgeMat,
    holoSubWireMat,
    noseOutlineMat,
    holoNodeBodyMat,
    holoNodeHeadMat,
    holoNodeTrailBodyMat,
    holoNodeTrailHeadMat,
    whiskerMat,
    palateDarkMat,
    fangMat,
    eyeCoreMat,
    eyeFlareMat,
    pawGlowMat,
    roarMouthGlowMat,
  );

  let nodeSeed = 4219;
  const nrand = () => {
    nodeSeed = (nodeSeed * 16807) % 2147483647;
    return (nodeSeed - 1) / 2147483646;
  };

  /**
   * Renders deep sapphire core + single crisp geodesic triangulation web + deduplicated starry constellation nodes
   * that keep triangles razor-sharp without double-additive whiteout blur.
   */
  const bodyFiberMat = new THREE.ShaderMaterial({
    vertexShader: BODY_FIBER_VERTEX_SHADER,
    fragmentShader: BODY_FIBER_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 0 },
      uOpacity: { value: 0.42 },
      uHover: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  localMaterials.push(bodyFiberMat);

  const hoverHitMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
  });
  localMaterials.push(hoverHitMat);

  const bodyHoverTargets: THREE.Object3D[] = [];
  const eyeHoverTargets: THREE.Object3D[] = [];
  const emptyHoverTargets: THREE.Object3D[] = [];
  const trailNodeMeshes: THREE.Points[] = [];

  const addHoloMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    nodeMode: 'body' | 'head' | 'none' = 'body',
    edgeThreshold = 16,
    includeSubWire = true,
  ): THREE.Group => {
    geometries.push(geo);
    const g = new THREE.Group();
    const core = new THREE.Mesh(geo, holoCoreMat);
    g.add(core);
    bodyHoverTargets.push(core);

    if (includeSubWire) {
      const wireGeo = new THREE.WireframeGeometry(geo);
      geometries.push(wireGeo);
      const wire = new THREE.LineSegments(wireGeo, holoEdgeMat);
      g.add(wire);
    } else {
      const edgeGeo = new THREE.EdgesGeometry(geo, edgeThreshold);
      geometries.push(edgeGeo);
      const edges = new THREE.LineSegments(edgeGeo, holoEdgeMat);
      g.add(edges);
    }

    if (nodeMode !== 'none') {
      const basePos = geo.attributes.position;
      const seen = new Set<string>();
      const uniqueVerts: Array<[number, number, number]> = [];
      for (let i = 0; i < basePos.count; i++) {
        const vx = basePos.getX(i);
        const vy = basePos.getY(i);
        const vz = basePos.getZ(i);
        const key = `${Math.round(vx * 350)},${Math.round(vy * 350)},${Math.round(vz * 350)}`;
        if (!seen.has(key)) {
          seen.add(key);
          uniqueVerts.push([vx, vy, vz]);
        }
      }

      // Add fine blue-white digital hologram micro-particles interpolated across triangle faces (body)
      const extraMicroPts: Array<[number, number, number]> = [];
      if (nodeMode === 'body' && geo.index) {
        const idxAttr = geo.index;
        for (let t = 0; t < idxAttr.count; t += 6) {
          const i0 = idxAttr.getX(t);
          const i1 = idxAttr.getX(t + 1);
          const i2 = idxAttr.getX(t + 2);
          const cx = (basePos.getX(i0) + basePos.getX(i1) + basePos.getX(i2)) / 3;
          const cy = (basePos.getY(i0) + basePos.getY(i1) + basePos.getY(i2)) / 3;
          const cz = (basePos.getZ(i0) + basePos.getZ(i1) + basePos.getZ(i2)) / 3;
          extraMicroPts.push([cx, cy, cz]);
        }
      }

      const totalPtCount = uniqueVerts.length + extraMicroPts.length;
      const ptPos = new Float32Array(totalPtCount * 3);
      const ptSize = new Float32Array(totalPtCount);
      const ptDrift = new Float32Array(totalPtCount * 3);

      for (let i = 0; i < uniqueVerts.length; i++) {
        const [vx, vy, vz] = uniqueVerts[i];
        ptPos[i * 3] = vx;
        ptPos[i * 3 + 1] = vy;
        ptPos[i * 3 + 2] = vz;
        ptSize[i] = nrand() > 0.64 ? 0.96 + nrand() * 0.44 : 0.34 + nrand() * 0.28;
        ptDrift[i * 3] = (nrand() - 0.5) * 1.4;
        ptDrift[i * 3 + 1] = 0.2 + nrand() * 0.8;
        ptDrift[i * 3 + 2] = (nrand() - 0.5) * 1.4;
      }

      for (let j = 0; j < extraMicroPts.length; j++) {
        const idx = uniqueVerts.length + j;
        const [vx, vy, vz] = extraMicroPts[j];
        ptPos[idx * 3] = vx;
        ptPos[idx * 3 + 1] = vy;
        ptPos[idx * 3 + 2] = vz;
        ptSize[idx] = 0.20 + nrand() * 0.16;
        ptDrift[idx * 3] = (nrand() - 0.5) * 1.4;
        ptDrift[idx * 3 + 1] = 0.2 + nrand() * 0.8;
        ptDrift[idx * 3 + 2] = (nrand() - 0.5) * 1.4;
      }

      const ptGeo = new THREE.BufferGeometry();
      ptGeo.setAttribute('position', new THREE.BufferAttribute(ptPos, 3));
      ptGeo.setAttribute('aNodeSize', new THREE.BufferAttribute(ptSize, 1));
      ptGeo.setAttribute('aAshDrift', new THREE.BufferAttribute(ptDrift, 3));
      geometries.push(ptGeo);

      const pts = new THREE.Points(ptGeo, nodeMode === 'head' ? holoNodeHeadMat : holoNodeBodyMat);
      g.add(pts);

      const trailPts = new THREE.Points(
        ptGeo,
        nodeMode === 'head' ? holoNodeTrailHeadMat : holoNodeTrailBodyMat,
      );
      trailPts.visible = false;
      trailPts.frustumCulled = false;
      g.add(trailPts);
      trailNodeMeshes.push(trailPts);
    }
    parent.add(g);
    return g;
  };

  /**
   * Builds longitudinal glowing fiber-optic muscle & contour strands directly along lofted rings
   * (zero transverse stripes: strands flow head-to-tail and shoulder-to-paw!).
   */
  const addLongitudinalFibers = (
    parent: THREE.Object3D,
    controlRings: LoftRing[],
    strandCount: number,
    rotX = 0,
  ): void => {
    const fPos: number[] = [];
    const fAlong: number[] = [];
    const fSeed: number[] = [];
    const segs = Math.max(8, (controlRings.length - 1) * 3);
    for (let s = 0; s < strandCount; s++) {
      const aBase = (s / strandCount) * Math.PI * 2;
      const seed = nrand();
      for (let k = 0; k < segs; k++) {
        const u0 = k / segs;
        const u1 = (k + 1) / segs;
        const sampleRing = (u: number) => {
          const idxF = u * (controlRings.length - 1);
          const i0 = Math.min(controlRings.length - 2, Math.floor(idxF));
          const lt = idxF - i0;
          const r0 = controlRings[i0];
          const r1 = controlRings[i0 + 1];
          const z = r0.z + (r1.z - r0.z) * lt;
          const yOff = r0.yOffset + (r1.yOffset - r0.yOffset) * lt;
          const rx = r0.rx + (r1.rx - r0.rx) * lt;
          const ryTop = r0.ryTop + (r1.ryTop - r0.ryTop) * lt;
          const ryBot = r0.ryBot + (r1.ryBot - r0.ryBot) * lt;
          const a = aBase + Math.sin(u * Math.PI * 1.5 + seed * 4.0) * 0.14;
          const cosA = Math.cos(a);
          const sinA = Math.sin(a);
          const ry = sinA >= 0 ? ryTop : ryBot;
          return [cosA * rx * 1.012, yOff + sinA * ry * 1.012, z] as const;
        };
        const p0 = sampleRing(u0);
        const p1 = sampleRing(u1);
        fPos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
        fAlong.push(u0, u1);
        fSeed.push(seed, seed);
      }
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
    fGeo.setAttribute('aAlong', new THREE.Float32BufferAttribute(fAlong, 1));
    fGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(fSeed, 1));
    if (rotX !== 0) fGeo.rotateX(rotX);
    geometries.push(fGeo);
    parent.add(new THREE.LineSegments(fGeo, bodyFiberMat));
  };

  // Whole body group stays hidden at scroll = 0 so strictly ONLY glowing eyes burn in darkness
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // ── 1. TALL, STATELY BIG-CAT TORSO, MUSCULAR CHEST & SLEEK WAIST ──
  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.24, 0.0);
  bodyGroup.add(spinePivot);

  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0.04, 0.20);
  spinePivot.add(chestGroup);

  // Deep muscular male lion thorax + high tucked waist + longitudinal fiber-optic strands
  const thoraxRings: LoftRing[] = [
    { z: -0.34, yOffset: 0.0, rx: 0.175, ryTop: 0.165, ryBot: 0.145, ridge: 0.020 },
    { z: -0.12, yOffset: 0.0, rx: 0.226, ryTop: 0.212, ryBot: 0.192, ridge: 0.026 },
    { z: 0.10, yOffset: 0.01, rx: 0.246, ryTop: 0.228, ryBot: 0.210, ridge: 0.032 },
    { z: 0.28, yOffset: 0.03, rx: 0.226, ryTop: 0.212, ryBot: 0.192, ridge: 0.026 },
    { z: 0.39, yOffset: 0.06, rx: 0.180, ryTop: 0.170, ryBot: 0.160 },
  ];
  const thoraxGeo = buildLoftedGeo(thoraxRings, 14, 1, 0.014);
  addHoloMesh(chestGroup, thoraxGeo, 'body', 16, true);
  addLongitudinalFibers(chestGroup, thoraxRings, 20);

  // Sculpted shoulder deltoids / traps
  for (const side of [-1, 1]) {
    const trapRings: LoftRing[] = [
      { z: -0.14, yOffset: 0.0, rx: 0.088, ryTop: 0.128, ryBot: 0.138 },
      { z: 0.0, yOffset: 0.01, rx: 0.116, ryTop: 0.162, ryBot: 0.176 },
      { z: 0.14, yOffset: 0.0, rx: 0.088, ryTop: 0.128, ryBot: 0.138 },
    ];
    const trapGeo = buildLoftedGeo(trapRings, 10, 1, 0.010);
    const trap = addHoloMesh(chestGroup, trapGeo, 'body', 18, true);
    trap.position.set(side * 0.175, 0.0, 0.11);
    trap.rotation.z = side * -0.12;
  }

  // Tapered athletic feline lumbar waist
  const waistGroup = new THREE.Group();
  waistGroup.position.set(0, 0.03, -0.18);
  spinePivot.add(waistGroup);

  const waistRings: LoftRing[] = [
    { z: -0.22, yOffset: 0.01, rx: 0.168, ryTop: 0.155, ryBot: 0.135, ridge: 0.018 },
    { z: 0.0, yOffset: 0.0, rx: 0.156, ryTop: 0.148, ryBot: 0.128, ridge: 0.018 },
    { z: 0.22, yOffset: 0.01, rx: 0.178, ryTop: 0.165, ryBot: 0.148, ridge: 0.018 },
  ];
  const waistGeo = buildLoftedGeo(waistRings, 12, 1, 0.014);
  addHoloMesh(waistGroup, waistGeo, 'body', 16, true);
  addLongitudinalFibers(waistGroup, waistRings, 16);

  // Muscular hindquarters / pelvis
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.04, -0.45);
  spinePivot.add(pelvisGroup);

  const pelvisRings: LoftRing[] = [
    { z: -0.24, yOffset: -0.02, rx: 0.148, ryTop: 0.148, ryBot: 0.142 },
    { z: -0.06, yOffset: 0.02, rx: 0.192, ryTop: 0.185, ryBot: 0.175, ridge: 0.022 },
    { z: 0.14, yOffset: 0.01, rx: 0.182, ryTop: 0.172, ryBot: 0.160 },
  ];
  const pelvisGeo = buildLoftedGeo(pelvisRings, 13, 1, 0.014);
  addHoloMesh(pelvisGroup, pelvisGeo, 'body', 16, true);
  addLongitudinalFibers(pelvisGroup, pelvisRings, 16);

  // ── 2. PROUD LION NECK, MAJESTIC REALISTIC FELINE HEAD, WHISKER PADS & TRIANGLE NOSE ──
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.15, 0.27);
  chestGroup.add(neckGroup);

  const neckGeo = buildLoftedGeo(
    [
      { z: -0.12, yOffset: -0.02, rx: 0.158, ryTop: 0.158, ryBot: 0.165 },
      { z: 0.04, yOffset: 0.03, rx: 0.136, ryTop: 0.138, ryBot: 0.142 },
      { z: 0.17, yOffset: 0.07, rx: 0.118, ryTop: 0.122, ryBot: 0.118 },
    ],
    10,
    1,
  );
  addHoloMesh(neckGroup, neckGeo, 'body', 18, false);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.15, 0.20);
  neckGroup.add(headGroup);

  const headEyeAnchor = new THREE.Object3D();
  headGroup.add(headEyeAnchor);

  // Noble, well-proportioned feline cranium with smooth subSteps=2 brow ridge & cheekbone facets
  const skullGeo = buildLoftedGeo(
    [
      { z: -0.14, yOffset: 0.01, rx: 0.168, ryTop: 0.150, ryBot: 0.146 },
      { z: -0.02, yOffset: 0.01, rx: 0.176, ryTop: 0.154, ryBot: 0.146 },
      { z: 0.09, yOffset: 0.008, rx: 0.156, ryTop: 0.134, ryBot: 0.126 },
      { z: 0.19, yOffset: -0.004, rx: 0.104, ryTop: 0.090, ryBot: 0.082 },
    ],
    16,
    2,
    0.001,
  );
  // Carve fierce lion brow furrow & cheekbones directly into skull (smoothly without hard creases)
  {
    const skPos = skullGeo.attributes.position;
    for (let i = 0; i < skPos.count; i++) {
      let vx = skPos.getX(i);
      let vy = skPos.getY(i);
      const vz = skPos.getZ(i);
      const frontW = Math.max(0, Math.min(1, (vz - 0.02) / 0.17));
      if (frontW > 0.01) {
        const ax = Math.abs(vx);
        // Deep serious V-frown crease down center nasal bridge
        if (vy > 0.005 && ax < 0.092) {
          vy -= (1 - ax / 0.092) * 0.032 * frontW;
        }
        // Subtle cheekbone flare just below eyes
        if (vy > -0.045 && vy < 0.02 && ax > 0.072) {
          vx *= 1.07;
        }
        // Subtle eye-socket hollowing under brow ridge
        if (vy > 0.0 && vy < 0.055 && ax > 0.035 && ax < 0.112) {
          vx *= 0.94;
        }
        skPos.setXYZ(i, vx, vy, vz);
      }
    }
    skullGeo.computeVertexNormals();
  }
  addHoloMesh(headGroup, skullGeo, 'head', 22, true);

  // Broad, boxy male lion muzzle bridge (heavier wider snout than tiger/lioness)
  const muzzleGeo = buildLoftedGeo(
    [
      { z: -0.02, yOffset: 0.005, rx: 0.104, ryTop: 0.076, ryBot: 0.052 },
      { z: 0.08, yOffset: -0.002, rx: 0.094, ryTop: 0.066, ryBot: 0.046 },
      { z: 0.16, yOffset: -0.008, rx: 0.080, ryTop: 0.054, ryBot: 0.040 },
      { z: 0.218, yOffset: -0.014, rx: 0.064, ryTop: 0.040, ryBot: 0.030 },
    ],
    12,
    1,
    0.001,
  );
  const muzzleGrp = addHoloMesh(headGroup, muzzleGeo, 'head', 22, true);
  muzzleGrp.position.set(0, -0.020, 0.158);

  // Broad sculpted leonine whisker pads flanking the wide snout
  for (const side of [-1, 1]) {
    const padGeo = buildSculptedGeo(0.048, 1, (x, y, z) => [x * 1.24, y * 0.78, z * 1.15]);
    const pad = addHoloMesh(headGroup, padGeo, 'head', 18, true);
    pad.position.set(side * 0.058, -0.038, 0.308);
    pad.rotation.y = side * 0.18;
  }

  // Broad inverted-triangle lion nose pad + luminous cyan outline contour
  const noseGeo = buildLoftedGeo(
    [
      { z: -0.018, yOffset: 0.004, rx: 0.054, ryTop: 0.020, ryBot: 0.023 },
      { z: 0.006, yOffset: 0.001, rx: 0.044, ryTop: 0.016, ryBot: 0.025 },
      { z: 0.020, yOffset: -0.004, rx: 0.017, ryTop: 0.008, ryBot: 0.011 },
    ],
    6,
    1,
    0.0,
  );
  const noseGrp = addHoloMesh(headGroup, noseGeo, 'head', 14, true);
  noseGrp.position.set(0, -0.004, 0.358);

  // Crisp triangle outline etched around front of lion nose
  const noseTriPts = [
    -0.050, 0.016, 0.368,   0.050, 0.016, 0.368,
    0.050, 0.016, 0.368,    0.0, -0.027, 0.378,
    0.0, -0.027, 0.378,    -0.050, 0.016, 0.368,
    0.0, -0.027, 0.378,     0.0, -0.046, 0.364,
  ];
  const noseOutlineGeo = new THREE.BufferGeometry();
  noseOutlineGeo.setAttribute('position', new THREE.Float32BufferAttribute(noseTriPts, 3));
  geometries.push(noseOutlineGeo);
  headGroup.add(new THREE.LineSegments(noseOutlineGeo, noseOutlineMat));

  // Fierce sculpted predator brow ridges arching angrily over the eyes
  for (const side of [-1, 1]) {
    const browGeo = buildSculptedGeo(0.048, 1, (x, y, z) => [
      x * 1.42,
      y * 0.64,
      z * 1.25,
    ]);
    const brow = addHoloMesh(headGroup, browGeo, 'head', 18, true);
    brow.position.set(side * 0.066, 0.070, 0.190);
    brow.rotation.set(0.14, side * -0.18, side * -0.30);
  }

  // Subtle short cyan facial whisker filaments tucked naturally near the snout
  const whiskerPos: number[] = [];
  for (const side of [-1, 1]) {
    for (let w = 0; w < 5; w++) {
      const yBase = -0.032 - w * 0.0055;
      const spreadY = (w - 2.0) * 0.010 - 0.014;
      const len = 0.068 + (w % 2) * 0.022;
      for (let s = 0; s < 4; s++) {
        const t0 = s / 4;
        const t1 = (s + 1) / 4;
        whiskerPos.push(
          side * (0.070 + t0 * len),
          yBase + t0 * spreadY - t0 * t0 * 0.026,
          0.328 - t0 * 0.062,
          side * (0.070 + t1 * len),
          yBase + t1 * spreadY - t1 * t1 * 0.026,
          0.328 - t1 * 0.062,
        );
      }
    }
  }
  const whiskerGeo = new THREE.BufferGeometry();
  whiskerGeo.setAttribute('position', new THREE.Float32BufferAttribute(whiskerPos, 3));
  geometries.push(whiskerGeo);
  headGroup.add(new THREE.LineSegments(whiskerGeo, whiskerMat));

  // Rounded, cupped African lion ears nestled cleanly in the upper-temple mane
  for (const side of [-1, 1]) {
    const earGeo = buildSculptedGeo(0.044, 1, (x, y, z) => [
      x * 0.96,
      y > 0 ? y * 0.82 : y * 0.48,
      z * 0.34 - Math.max(0, 0.028 - Math.hypot(x, y)) * 0.28,
    ]);
    const ear = addHoloMesh(headGroup, earGeo, 'head', 22, true);
    ear.position.set(side * 0.132, 0.110, 0.028);
    ear.rotation.set(-0.15, side * 0.42, side * -0.44);
  }

  // Deep recessed sapphire-black inner mouth cavity (curved inside muzzle — zero flat box!)
  const palateGeo = new THREE.SphereGeometry(0.062, 12, 8, 0, Math.PI, 0, Math.PI * 0.65);
  palateGeo.scale(0.95, 0.88, 1.32);
  geometries.push(palateGeo);
  const palateMesh = new THREE.Mesh(palateGeo, palateDarkMat);
  palateMesh.position.set(0, -0.048, 0.245);
  palateMesh.rotation.x = Math.PI * 0.18;
  headGroup.add(palateMesh);

  // Sleek, sharp Upper & Lower Canine Fangs + Neat Tiny 4-Tooth Incisor Rows
  const fangGeo = new THREE.ConeGeometry(0.0080, 0.042, 8);
  geometries.push(fangGeo);
  for (const side of [-1, 1]) {
    const upperFang = new THREE.Mesh(fangGeo, fangMat);
    upperFang.rotation.x = Math.PI;
    upperFang.position.set(side * 0.036, -0.068, 0.318);
    headGroup.add(upperFang);
  }
  const incisorGeo = new THREE.ConeGeometry(0.0040, 0.015, 6);
  geometries.push(incisorGeo);
  for (let i = -1.5; i <= 1.5; i += 1) {
    const inc = new THREE.Mesh(incisorGeo, fangMat);
    inc.rotation.x = Math.PI;
    const archZ = 0.332 - Math.abs(i) * 0.004;
    inc.position.set(i * 0.011, -0.055, archZ);
    headGroup.add(inc);
  }

  // Sleek U-shaped feline Lower Jaw & Goatee Chin
  const lowerJawPivot = new THREE.Group();
  lowerJawPivot.position.set(0, -0.062, 0.112);
  headGroup.add(lowerJawPivot);

  const jawGeo = buildLoftedGeo(
    [
      { z: 0.0, yOffset: 0.0, rx: 0.084, ryTop: 0.024, ryBot: 0.034 },
      { z: 0.10, yOffset: -0.004, rx: 0.070, ryTop: 0.021, ryBot: 0.032 },
      { z: 0.18, yOffset: -0.007, rx: 0.048, ryTop: 0.017, ryBot: 0.025 },
      { z: 0.22, yOffset: -0.009, rx: 0.022, ryTop: 0.009, ryBot: 0.014 },
    ],
    10,
    1,
    0.001,
  );
  addHoloMesh(lowerJawPivot, jawGeo, 'head', 22, true);

  for (const side of [-1, 1]) {
    const lowerFang = new THREE.Mesh(fangGeo, fangMat);
    lowerFang.scale.setScalar(0.80);
    lowerFang.position.set(side * 0.036, 0.012, 0.194);
    lowerJawPivot.add(lowerFang);
  }
  for (let i = -1.5; i <= 1.5; i += 1) {
    const lowerInc = new THREE.Mesh(incisorGeo, fangMat);
    lowerInc.scale.setScalar(0.75);
    const archZ = 0.207 - Math.abs(i) * 0.003;
    lowerInc.position.set(i * 0.011, 0.006, archZ);
    lowerJawPivot.add(lowerInc);
  }

  // Powerful square leonine chin & full jaw beard
  const chinBeardGeo = buildSculptedGeo(0.052, 1, (x, y, z) => [
    x * 1.15,
    y * 0.78,
    z * 1.20,
  ]);
  const chinBeard = addHoloMesh(lowerJawPivot, chinBeardGeo, 'head', 18, true);
  chinBeard.position.set(0, -0.026, 0.172);

  // Soft plasma breath glow inside roaring throat
  const throatGlowGeo = new THREE.PlaneGeometry(0.15, 0.11);
  geometries.push(throatGlowGeo);
  const throatGlow = new THREE.Mesh(throatGlowGeo, roarMouthGlowMat);
  throatGlow.position.set(0, -0.050, 0.24);
  headGroup.add(throatGlow);

  // ── 3. FULL LION MANE CROWN + NECK & SHOULDER MANTLE (SAPPHIRE & ELECTRIC CYAN, NO WHITE BLOWOUT!) ─
  const crownStrandCount = 560;
  const chestStrandCount = 150;
  const strandCount = crownStrandCount + chestStrandCount;
  const segsPerStrand = 13;
  const totalVerts = strandCount * segsPerStrand * 2;
  const manePos = new Float32Array(totalVerts * 3);
  const maneAlong = new Float32Array(totalVerts);
  const maneSeed = new Float32Array(totalVerts * 3);

  const ribbonCount = 500;
  const ribbonVertsPerStrand = (segsPerStrand + 1) * 2;
  const ribPos = new Float32Array(ribbonCount * ribbonVertsPerStrand * 3);
  const ribAlong = new Float32Array(ribbonCount * ribbonVertsPerStrand);
  const ribCross = new Float32Array(ribbonCount * ribbonVertsPerStrand);
  const ribSeed = new Float32Array(ribbonCount * ribbonVertsPerStrand * 3);
  const ribIndices: number[] = [];

  const maneStarCount = strandCount * 2;
  const maneStarPos = new Float32Array(maneStarCount * 3);
  const maneStarAlong = new Float32Array(maneStarCount);
  const maneStarSeed = new Float32Array(maneStarCount * 3);

  let sSeed = 9182;
  const srand = () => {
    sSeed = (sSeed * 16807) % 2147483647;
    return (sSeed - 1) / 2147483646;
  };

  let mvIdx = 0;
  let msIdx = 0;
  let rvIdx = 0;
  const plumeConstellationNodes: Array<{ pos: THREE.Vector3; along: number; seed: [number, number, number] }> = [];
  for (let s = 0; s < strandCount; s++) {
    const isChestLock = s >= crownStrandCount;
    const angle = isChestLock
      ? -Math.PI * 0.5 + (srand() - 0.5) * 1.25
      : (s / crownStrandCount) * Math.PI * 2 + (srand() - 0.5) * 0.04;
    const crownBias = Math.max(0, Math.sin(angle));
    const sideBias = Math.abs(Math.cos(angle));
    const beardBias = Math.max(0, -Math.sin(angle));
    const layer = s % 4;

    // Flowing curly lion mane locks wrapping ears, cheekbones, jawline & chest bib
    const clusterWave = Math.sin(angle * 10.0) * 0.65 + Math.cos(angle * 6.0) * 0.35;
    const seedX = srand();
    const seedY = srand();
    const seedZ = srand();
    const curlDir = (clusterWave >= 0 ? 1 : -1) * (0.72 + Math.abs(clusterWave) * 0.45);
    const tangentX = -Math.sin(angle);
    const tangentY = Math.cos(angle);

    const pts: THREE.Vector3[] = [];
    if (!isChestLock) {
      // Leave subtle ear-socket parting around upper-temple ears so rounded lion ears stay recognizable
      const earDistR = Math.abs(angle - 0.88);
      const earDistL = Math.abs(angle - (Math.PI - 0.88));
      const nearEar = Math.max(
        Math.max(0, 1 - earDistR / 0.30),
        Math.max(0, 1 - earDistL / 0.30),
      );
      const rootR = 0.138 + layer * 0.016 + srand() * 0.014;
      const sx = Math.cos(angle) * rootR * (1.06 + sideBias * 0.10);
      const sy = Math.sin(angle) * rootR * (0.94 + crownBias * 0.04) + 0.006;
      const sz = 0.095 - layer * 0.045 - srand() * 0.035 - nearEar * 0.08;

      const radialLen =
        0.118 +
        layer * 0.038 +
        crownBias * 0.048 +
        sideBias * 0.068 +
        beardBias * 0.042 +
        clusterWave * 0.020 +
        srand() * 0.022;
      const backSweep = 0.145 + layer * 0.072 + crownBias * 0.068 + srand() * 0.042 + nearEar * 0.06;

      for (let k = 0; k <= segsPerStrand; k++) {
        const t = k / segsPerStrand;
        const outCurve = Math.pow(t, 0.72);
        const sLoop =
          (Math.sin(t * Math.PI * 1.65 + clusterWave * 1.2) * 0.028 + Math.pow(t, 1.45) * 0.026) *
          curlDir *
          (0.65 + layer * 0.15);
        const flareX = Math.cos(angle) * radialLen * outCurve + tangentX * sLoop;
        const flareY =
          Math.sin(angle) * radialLen * outCurve +
          tangentY * sLoop +
          t * (crownBias * 0.010 - beardBias * 0.055);
        const sweepZ = sz - backSweep * Math.pow(t, 1.22);
        pts.push(new THREE.Vector3(sx + flareX, sy + flareY, sweepZ));
      }
      if (layer >= 2 && s % 3 === 0) {
        const idxA = Math.floor(segsPerStrand * 0.58);
        const idxB = Math.floor(segsPerStrand * 0.90);
        plumeConstellationNodes.push({ pos: pts[idxA], along: idxA / segsPerStrand, seed: [seedX, seedY, seedZ] });
        plumeConstellationNodes.push({ pos: pts[idxB], along: idxB / segsPerStrand, seed: [seedX, seedY, seedZ] });
      }
    } else {
      // Full cheek-to-shoulder & V-bib chest mane cascading richly over throat & brisket
      const spreadX = (angle + Math.PI * 0.5) * 0.30;
      const sx = spreadX;
      const sy = -0.075 - srand() * 0.045;
      const sz = 0.075 + (1 - Math.abs(spreadX) * 2.0) * 0.055;
      const dropLen = 0.30 + (1 - Math.min(1, Math.abs(spreadX) * 2.2)) * 0.24 + srand() * 0.05;
      for (let k = 0; k <= segsPerStrand; k++) {
        const t = k / segsPerStrand;
        const vConverge = (1 - t * 0.58) * sx;
        const curlX = Math.sin(t * Math.PI * 1.6 + seedX * 2.8) * 0.024 * curlDir;
        const dropY = sy - t * dropLen;
        const archZ = sz + Math.sin(t * Math.PI) * 0.048 - t * 0.068;
        pts.push(new THREE.Vector3(vConverge + curlX, dropY, archZ));
      }
    }

    if (s < ribbonCount) {
      const baseVertex = rvIdx;
      for (let k = 0; k <= segsPerStrand; k++) {
        const t = k / segsPerStrand;
        const halfW = (0.028 + (3 - layer) * 0.0025) * (1.0 - t * 0.65) * Math.sin(Math.min(1, t * 4.2) * Math.PI * 0.5);
        const p = pts[k];

        for (const side of [-1, 1]) {
          ribPos[rvIdx * 3] = p.x + side * tangentX * halfW;
          ribPos[rvIdx * 3 + 1] = p.y + side * tangentY * halfW;
          ribPos[rvIdx * 3 + 2] = p.z;
          ribAlong[rvIdx] = t;
          ribCross[rvIdx] = side;
          ribSeed[rvIdx * 3] = seedX;
          ribSeed[rvIdx * 3 + 1] = seedY;
          ribSeed[rvIdx * 3 + 2] = seedZ;
          rvIdx++;
        }
      }
      for (let k = 0; k < segsPerStrand; k++) {
        const a = baseVertex + k * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        ribIndices.push(a, b, c, b, d, c);
      }
    }

    for (const pick of [Math.floor(segsPerStrand * 0.48), Math.floor(segsPerStrand * 0.90)]) {
      const sp = pts[pick];
      maneStarPos[msIdx * 3] = sp.x;
      maneStarPos[msIdx * 3 + 1] = sp.y;
      maneStarPos[msIdx * 3 + 2] = sp.z;
      maneStarAlong[msIdx] = pick / segsPerStrand;
      maneStarSeed[msIdx * 3] = seedX;
      maneStarSeed[msIdx * 3 + 1] = seedY;
      maneStarSeed[msIdx * 3 + 2] = seedZ;
      msIdx++;
    }

    for (let k = 0; k < segsPerStrand; k++) {
      const p0 = pts[k];
      const p1 = pts[k + 1];
      const t0 = k / segsPerStrand;
      const t1 = (k + 1) / segsPerStrand;

      manePos[mvIdx * 3] = p0.x;
      manePos[mvIdx * 3 + 1] = p0.y;
      manePos[mvIdx * 3 + 2] = p0.z;
      maneAlong[mvIdx] = t0;
      maneSeed[mvIdx * 3] = seedX;
      maneSeed[mvIdx * 3 + 1] = seedY;
      maneSeed[mvIdx * 3 + 2] = seedZ;
      mvIdx++;

      manePos[mvIdx * 3] = p1.x;
      manePos[mvIdx * 3 + 1] = p1.y;
      manePos[mvIdx * 3 + 2] = p1.z;
      maneAlong[mvIdx] = t1;
      maneSeed[mvIdx * 3] = seedX;
      maneSeed[mvIdx * 3 + 1] = seedY;
      maneSeed[mvIdx * 3 + 2] = seedZ;
      mvIdx++;
    }
  }

  // Flowing constellation web linking sweeping mane plume star nodes (matches image_3549e4cd!)
  const webPos: number[] = [];
  const webAlong: number[] = [];
  const webSeed: number[] = [];
  for (let i = 0; i < plumeConstellationNodes.length; i++) {
    const a = plumeConstellationNodes[i];
    for (let j = i + 1; j < Math.min(plumeConstellationNodes.length, i + 14); j++) {
      const b = plumeConstellationNodes[j];
      const dist = a.pos.distanceTo(b.pos);
      if (dist > 0.045 && dist < 0.16 && ((i + j) % 3 === 0)) {
        webPos.push(a.pos.x, a.pos.y, a.pos.z, b.pos.x, b.pos.y, b.pos.z);
        webAlong.push(a.along, b.along);
        webSeed.push(a.seed[0], a.seed[1], a.seed[2], b.seed[0], b.seed[1], b.seed[2]);
      }
    }
  }
  const maneWebGeo = new THREE.BufferGeometry();
  maneWebGeo.setAttribute('position', new THREE.Float32BufferAttribute(webPos, 3));
  maneWebGeo.setAttribute('aAlong', new THREE.Float32BufferAttribute(webAlong, 1));
  maneWebGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(webSeed, 3));
  geometries.push(maneWebGeo);

  const maneRibbonGeo = new THREE.BufferGeometry();
  maneRibbonGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3));
  maneRibbonGeo.setAttribute('aAlong', new THREE.BufferAttribute(ribAlong, 1));
  maneRibbonGeo.setAttribute('aCross', new THREE.BufferAttribute(ribCross, 1));
  maneRibbonGeo.setAttribute('aSeed', new THREE.BufferAttribute(ribSeed, 3));
  maneRibbonGeo.setIndex(ribIndices);
  geometries.push(maneRibbonGeo);

  // NormalBlending prevents additive whiteout so overlapping locks stay deep sapphire & electric cyan!
  const maneRibbonMat = new THREE.ShaderMaterial({
    vertexShader: MANE_RIBBON_VERTEX_SHADER,
    fragmentShader: MANE_RIBBON_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 0 },
      uRoar: { value: 0 },
      uMorph: { value: 0 },
      uCursorLocal: { value: new THREE.Vector3() },
      uCursorStrength: { value: 0 },
      uOpacity: { value: 0.72 },
      uColorA: { value: new THREE.Color(0.015, 0.15, 0.50) },
      uColorB: { value: new THREE.Color(0.09, 0.58, 1.08) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  localMaterials.push(maneRibbonMat);

  const maneRibbons = new THREE.Mesh(maneRibbonGeo, maneRibbonMat);
  maneRibbons.frustumCulled = false;
  headGroup.add(maneRibbons);

  const maneGeo = new THREE.BufferGeometry();
  maneGeo.setAttribute('position', new THREE.BufferAttribute(manePos, 3));
  maneGeo.setAttribute('aAlong', new THREE.BufferAttribute(maneAlong, 1));
  maneGeo.setAttribute('aSeed', new THREE.BufferAttribute(maneSeed, 3));
  geometries.push(maneGeo);

  const maneMat = new THREE.ShaderMaterial({
    vertexShader: MANE_VERTEX_SHADER,
    fragmentShader: MANE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 0 },
      uRoar: { value: 0 },
      uMorph: { value: 0 },
      uCursorLocal: { value: new THREE.Vector3() },
      uCursorStrength: { value: 0 },
      uOpacity: { value: 0.26 },
      uColorA: { value: new THREE.Color(0.04, 0.42, 0.98) },
      uColorB: { value: new THREE.Color(0.28, 0.84, 1.28) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  localMaterials.push(maneMat);

  const maneFilaments = new THREE.LineSegments(maneGeo, maneMat);
  maneFilaments.frustumCulled = false;
  headGroup.add(maneFilaments);

  const maneConstellationWeb = new THREE.LineSegments(maneWebGeo, maneMat);
  maneConstellationWeb.frustumCulled = false;
  headGroup.add(maneConstellationWeb);

  // Full Neck, Throat & Shoulder Lion Mantle (eliminates any under-chin neck gap!)
  const mantleCount = 340;
  const collarCount = 220;
  const totalMantleCount = mantleCount + collarCount;
  const mantleSegs = 10;
  const mRibVerts = totalMantleCount * (mantleSegs + 1) * 2;
  const mRibPos = new Float32Array(mRibVerts * 3);
  const mRibAlong = new Float32Array(mRibVerts);
  const mRibCross = new Float32Array(mRibVerts);
  const mRibSeed = new Float32Array(mRibVerts * 3);
  const mRibIdx: number[] = [];
  const mStarPos = new Float32Array(totalMantleCount * 3);
  const mStarAlong = new Float32Array(totalMantleCount);
  const mStarSeed = new Float32Array(totalMantleCount * 3);

  let mrIdx = 0;
  for (let m = 0; m < totalMantleCount; m++) {
    const isThroatCollar = m >= mantleCount;
    const seedX = srand();
    const seedY = srand();
    const seedZ = srand();
    const baseV = mrIdx;

    if (!isThroatCollar) {
      const phi = (m / mantleCount) * Math.PI * 2 + (srand() - 0.5) * 0.08;
      const zTier = (m % 3) * 0.095 - 0.03;
      const baseRx = 0.184 + (m % 3) * 0.025;
      const baseRy = 0.180 + (m % 3) * 0.022;
      const sx = Math.cos(phi) * baseRx;
      const sy = Math.sin(phi) * baseRy + 0.04;
      const sz = 0.12 - zTier;
      const tanX = -Math.sin(phi);
      const tanY = Math.cos(phi);
      const topMask = Math.max(0, Math.sin(phi));
      const flowLen = 0.36 + topMask * 0.20 + srand() * 0.10;
      const flareOut = 0.09 + Math.abs(Math.cos(phi)) * 0.07 + topMask * 0.075;

      for (let k = 0; k <= mantleSegs; k++) {
        const t = k / mantleSegs;
        const wave = Math.sin(t * Math.PI * 1.5 + seedX * 4.5) * 0.026;
        const px = sx + Math.cos(phi) * flareOut * Math.pow(t, 0.85) + tanX * wave;
        const py = sy + Math.sin(phi) * flareOut * 0.70 * Math.pow(t, 0.85) + topMask * t * 0.075 - (1 - topMask) * t * 0.095;
        const pz = sz - t * flowLen;

        if (k === Math.floor(mantleSegs * 0.8)) {
          mStarPos[m * 3] = px;
          mStarPos[m * 3 + 1] = py;
          mStarPos[m * 3 + 2] = pz;
          mStarAlong[m] = t;
          mStarSeed[m * 3] = seedX;
          mStarSeed[m * 3 + 1] = seedY;
          mStarSeed[m * 3 + 2] = seedZ;
        }

        const halfW = 0.029 * (1.0 - t * 0.65) * Math.sin(Math.min(1, t * 4.0) * Math.PI * 0.5);
        for (const side of [-1, 1]) {
          mRibPos[mrIdx * 3] = px + side * tanX * halfW;
          mRibPos[mrIdx * 3 + 1] = py + side * tanY * halfW;
          mRibPos[mrIdx * 3 + 2] = pz;
          mRibAlong[mrIdx] = t;
          mRibCross[mrIdx] = side;
          mRibSeed[mrIdx * 3] = seedX;
          mRibSeed[mrIdx * 3 + 1] = seedY;
          mRibSeed[mrIdx * 3 + 2] = seedZ;
          mrIdx++;
        }
      }
    } else {
      // Dense downward throat & brisket mane collar rising right up under the lower jaw & cheeks
      const idx = m - mantleCount;
      const spreadPhi = -Math.PI * 0.5 + ((idx / collarCount) - 0.5) * Math.PI * 1.15;
      const tier = idx % 3;
      const sx = Math.cos(spreadPhi) * (0.142 + tier * 0.022);
      const sy = Math.sin(spreadPhi) * 0.115 + 0.088 - tier * 0.018;
      const sz = 0.205 - tier * 0.048;
      const dropLen = 0.36 + Math.max(0, -Math.sin(spreadPhi)) * 0.18 + srand() * 0.06;
      const tanX = -Math.sin(spreadPhi);
      const tanY = Math.cos(spreadPhi);

      for (let k = 0; k <= mantleSegs; k++) {
        const t = k / mantleSegs;
        const wave = Math.sin(t * Math.PI * 1.5 + seedX * 4.2) * 0.022;
        const px = sx * (1.0 - t * 0.28) + wave;
        const py = sy - t * dropLen;
        const pz = sz + Math.sin(t * Math.PI) * 0.042 - t * 0.16;

        if (k === Math.floor(mantleSegs * 0.75)) {
          mStarPos[m * 3] = px;
          mStarPos[m * 3 + 1] = py;
          mStarPos[m * 3 + 2] = pz;
          mStarAlong[m] = t;
          mStarSeed[m * 3] = seedX;
          mStarSeed[m * 3 + 1] = seedY;
          mStarSeed[m * 3 + 2] = seedZ;
        }

        const halfW = 0.030 * (1.0 - t * 0.60) * Math.sin(Math.min(1, t * 4.0) * Math.PI * 0.5);
        for (const side of [-1, 1]) {
          mRibPos[mrIdx * 3] = px + side * tanX * halfW;
          mRibPos[mrIdx * 3 + 1] = py + side * tanY * halfW;
          mRibPos[mrIdx * 3 + 2] = pz;
          mRibAlong[mrIdx] = t;
          mRibCross[mrIdx] = side;
          mRibSeed[mrIdx * 3] = seedX;
          mRibSeed[mrIdx * 3 + 1] = seedY;
          mRibSeed[mrIdx * 3 + 2] = seedZ;
          mrIdx++;
        }
      }
    }
    for (let k = 0; k < mantleSegs; k++) {
      const a = baseV + k * 2;
      mRibIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const neckMantleGeo = new THREE.BufferGeometry();
  neckMantleGeo.setAttribute('position', new THREE.BufferAttribute(mRibPos, 3));
  neckMantleGeo.setAttribute('aAlong', new THREE.BufferAttribute(mRibAlong, 1));
  neckMantleGeo.setAttribute('aCross', new THREE.BufferAttribute(mRibCross, 1));
  neckMantleGeo.setAttribute('aSeed', new THREE.BufferAttribute(mRibSeed, 3));
  neckMantleGeo.setIndex(mRibIdx);
  geometries.push(neckMantleGeo);

  const neckMantleMesh = new THREE.Mesh(neckMantleGeo, maneRibbonMat);
  neckMantleMesh.frustumCulled = false;
  neckGroup.add(neckMantleMesh);

  const maneStarGeo = new THREE.BufferGeometry();
  maneStarGeo.setAttribute('position', new THREE.BufferAttribute(maneStarPos, 3));
  maneStarGeo.setAttribute('aAlong', new THREE.BufferAttribute(maneStarAlong, 1));
  maneStarGeo.setAttribute('aSeed', new THREE.BufferAttribute(maneStarSeed, 3));
  geometries.push(maneStarGeo);

  const maneStarMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aAlong;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uSpeed;
      uniform float uRoar;
      uniform float uMorph;
      uniform float uScatter;
      uniform float uPixelRatio;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float wavePhase = uTime * (2.3 + uSpeed * 3.4) - aAlong * 4.6 + aSeed.x * 6.2831;
        float swayAmp = pow(aAlong, 1.35) * (0.042 + uSpeed * 0.062 + uRoar * 0.09);
        p.x += sin(wavePhase) * swayAmp * (0.6 + aSeed.y * 0.6);
        p.y += cos(wavePhase * 0.85 + aSeed.z * 3.14) * swayAmp * 0.68 + pow(aAlong, 1.45) * uRoar * 0.08;
        p.z -= aAlong * (uSpeed * 0.15 + uMorph * 0.38);

        if (uScatter > 0.005) {
          float burst = uScatter * (0.3 + 0.7 * abs(sin(uTime * 9.0 + aSeed.x * 18.0)));
          p += normalize(p + vec3(0.001)) * (0.14 * burst);
          p.z -= (0.28 + aAlong * 0.32) * burst;
        }

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        vAlpha = (1.0 - smoothstep(0.65, 1.0, aAlong)) * (0.55 + 0.45 * sin(uTime * 4.2 + aSeed.x * 12.0));
        gl_PointSize = clamp((0.036 + aSeed.y * 0.042) * (1.0 + uScatter * 0.35) * uPixelRatio * (340.0 / max(0.5, -mvPos.z)), 1.8, 19.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 14.0);
        float halo = exp(-d * d * 4.0) * 0.42;
        float a = (core * 0.95 + halo) * vAlpha * uOpacity * smoothstep(1.0, 0.72, d);
        if (a < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(0.18, 0.78, 1.45), vec3(0.82, 1.38, 1.85), core), a);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 0 },
      uRoar: { value: 0 },
      uMorph: { value: 0 },
      uScatter: { value: 0 },
      uOpacity: { value: 0.85 },
      uPixelRatio: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  localMaterials.push(maneStarMat);

  const maneStars = new THREE.Points(maneStarGeo, maneStarMat);
  maneStars.frustumCulled = false;
  headGroup.add(maneStars);

  const mantleStarGeo = new THREE.BufferGeometry();
  mantleStarGeo.setAttribute('position', new THREE.BufferAttribute(mStarPos, 3));
  mantleStarGeo.setAttribute('aAlong', new THREE.BufferAttribute(mStarAlong, 1));
  mantleStarGeo.setAttribute('aSeed', new THREE.BufferAttribute(mStarSeed, 3));
  geometries.push(mantleStarGeo);
  const mantleStars = new THREE.Points(mantleStarGeo, maneStarMat);
  mantleStars.frustumCulled = false;
  neckGroup.add(mantleStars);

  // Invisible zero-overdraw hover envelopes covering the flowing mane halo and torso/limbs
  const maneHitGeo = new THREE.SphereGeometry(0.50, 8, 6);
  const torsoHitGeo = new THREE.SphereGeometry(0.56, 8, 6);
  torsoHitGeo.scale(0.88, 1.08, 1.45);
  geometries.push(maneHitGeo, torsoHitGeo);

  const maneHitMesh = new THREE.Mesh(maneHitGeo, hoverHitMat);
  maneHitMesh.position.set(0, 0.04, -0.04);
  headGroup.add(maneHitMesh);
  bodyHoverTargets.push(maneHitMesh);

  const torsoHitMesh = new THREE.Mesh(torsoHitGeo, hoverHitMat);
  torsoHitMesh.position.set(0, -0.14, -0.10);
  spinePivot.add(torsoHitMesh);
  bodyHoverTargets.push(torsoHitMesh);

  // ── 4. BLAZING PREDATOR STAR EYES (ONLY ELEMENT VISIBLE AT SCROLL = 0) ─
  const eyeOnlyRoot = new THREE.Group();
  root.add(eyeOnlyRoot);

  const eyeIrisGeo = new THREE.PlaneGeometry(0.072, 0.042);
  const eyeFlareGeo = new THREE.PlaneGeometry(0.165, 0.092);
  const eyeHitGeo = new THREE.SphereGeometry(0.24, 8, 6);
  geometries.push(eyeIrisGeo, eyeFlareGeo, eyeHitGeo);

  const eyeHitMesh = new THREE.Mesh(eyeHitGeo, hoverHitMat);
  eyeHitMesh.position.set(0, 0.032, 0.21);
  eyeOnlyRoot.add(eyeHitMesh);
  eyeHoverTargets.push(eyeHitMesh);

  const eyeFlares: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const iris = new THREE.Mesh(eyeIrisGeo, eyeCoreMat);
    iris.position.set(side * 0.068, 0.032, 0.208);
    iris.rotation.z = side * 0.26;

    const flare = new THREE.Mesh(eyeFlareGeo, eyeFlareMat);
    flare.position.set(side * 0.068, 0.032, 0.216);
    flare.rotation.z = side * 0.22;
    eyeFlares.push(flare);

    eyeOnlyRoot.add(iris, flare);
  }

  // Biometric Awakening Cranial Laser Sweep overlay strictly during opening intro (scroll <= 0.03)
  const bioPts: number[] = [];
  const bioOrder: number[] = [];
  const addBioLine = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    orderA: number, orderB: number,
  ) => {
    bioPts.push(ax, ay, az, bx, by, bz);
    bioOrder.push(orderA, orderB);
  };
  for (const s of [-1, 1]) {
    // Brow arch -> temple -> crown crest -> cheek contour -> nose bridge
    addBioLine(s * 0.025, 0.048, 0.215, s * 0.098, 0.078, 0.195, 0.10, 0.35);
    addBioLine(s * 0.098, 0.078, 0.195, s * 0.155, 0.112, 0.115, 0.35, 0.62);
    addBioLine(s * 0.155, 0.112, 0.115, s * 0.195, 0.025, 0.055, 0.62, 0.85);
    addBioLine(s * 0.098, 0.078, 0.195, s * 0.112, -0.025, 0.215, 0.32, 0.68);
    addBioLine(s * 0.112, -0.025, 0.215, s * 0.052, -0.048, 0.295, 0.68, 0.92);
    addBioLine(s * 0.052, -0.008, 0.295, 0, -0.026, 0.312, 0.45, 0.78);
  }
  const bioGeo = new THREE.BufferGeometry();
  bioGeo.setAttribute('position', new THREE.Float32BufferAttribute(bioPts, 3));
  bioGeo.setAttribute('aOrder', new THREE.Float32BufferAttribute(bioOrder, 1));
  geometries.push(bioGeo);

  const bioLaserMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aOrder;
      varying float vOrder;
      void main() {
        vOrder = aOrder;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPulse;
      uniform float uScanPos;
      varying float vOrder;
      void main() {
        float beam = exp(-pow((vOrder - uScanPos) * 4.5, 2.0));
        float alpha = uPulse * (0.28 + beam * 0.72);
        if (alpha < 0.02) discard;
        vec3 col = mix(vec3(0.08, 0.56, 1.35), vec3(0.65, 1.55, 2.35), beam);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    uniforms: {
      uPulse: { value: 0 },
      uScanPos: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  localMaterials.push(bioLaserMat);
  const bioLaserLines = new THREE.LineSegments(bioGeo, bioLaserMat);
  bioLaserLines.visible = false;
  eyeOnlyRoot.add(bioLaserLines);

  // ── 5. TALL COLUMNAR MUSCULAR LION LIMBS, COMPACT PAWS & GLOWING 5 CLAW-TOES ─
  const buildMuscleLimbPart = (
    topRx: number,
    topRz: number,
    midRx: number,
    midRz: number,
    botRx: number,
    botRz: number,
    len: number,
  ): { geo: THREE.BufferGeometry; rings: LoftRing[] } => {
    const rings: LoftRing[] = [
      { z: 0.02, yOffset: 0.0, rx: topRx * 0.78, ryTop: topRz * 0.78, ryBot: topRz * 0.78 },
      { z: -len * 0.08, yOffset: 0.0, rx: topRx, ryTop: topRz, ryBot: topRz },
      { z: -len * 0.44, yOffset: 0.012, rx: midRx, ryTop: midRz * 1.06, ryBot: midRz * 0.96 },
      { z: -len * 0.88, yOffset: 0.0, rx: botRx, ryTop: botRz, ryBot: botRz },
      { z: -len * 1.03, yOffset: 0.0, rx: botRx * 0.78, ryTop: botRz * 0.78, ryBot: botRz * 0.78 },
    ];
    const geo = buildLoftedGeo(rings, 12, 1);
    geo.rotateX(-Math.PI * 0.5);
    geo.computeVertexNormals();
    return { geo, rings };
  };

  const foreUpperPart = buildMuscleLimbPart(0.130, 0.146, 0.118, 0.130, 0.086, 0.096, 0.34);
  const foreLowerPart = buildMuscleLimbPart(0.088, 0.098, 0.080, 0.090, 0.068, 0.078, 0.34);
  const hindUpperPart = buildMuscleLimbPart(0.134, 0.162, 0.118, 0.142, 0.080, 0.094, 0.35);
  const hindLowerPart = buildMuscleLimbPart(0.080, 0.094, 0.070, 0.082, 0.062, 0.072, 0.34);

  const jointCapGeo = buildSculptedGeo(0.072, 2, (x, y, z) => [x * 0.94, y * 0.96, z * 1.04]);

  // Heavy, muscular arched leonine paw
  const pawBaseGeo = buildSculptedGeo(0.080, 2, (x, y, z) => [
    x * 0.98,
    y > 0 ? y * 0.82 : Math.max(-0.018, y * 0.28),
    z * 1.08,
  ]);
  pawBaseGeo.translate(0, -0.014, 0.026);

  // Sculpted muscular lion toes + bold curved glowing sapphire-white talons (matches image_3549e4cd!)
  const toeGeo = buildSculptedGeo(0.024, 1, (x, y, z) => [
    x * 0.84,
    y > 0 ? y * 1.10 - Math.max(0, z) * 0.22 : Math.max(-0.010, y * 0.35),
    z * 1.85,
  ]);

  const clawGeo = new THREE.ConeGeometry(0.0095, 0.052, 7);
  clawGeo.rotateX(Math.PI * 0.68);
  geometries.push(clawGeo);

  const toeFlareGeo = new THREE.PlaneGeometry(0.044, 0.044);
  geometries.push(toeFlareGeo);

  const pawHaloGeo = new THREE.PlaneGeometry(0.36, 0.36);
  pawHaloGeo.rotateX(-Math.PI * 0.5);
  geometries.push(pawHaloGeo);

  const pawAuras: THREE.Mesh[] = [];

  const buildLimb = (
    parent: THREE.Group,
    anchor: [number, number, number],
    isHind: boolean,
  ): CyberLimbRig => {
    const upperPart = isHind ? hindUpperPart : foreUpperPart;
    const lowerPart = isHind ? hindLowerPart : foreLowerPart;

    const upperPivot = new THREE.Group();
    upperPivot.position.set(anchor[0], anchor[1], anchor[2]);
    parent.add(upperPivot);

    addHoloMesh(upperPivot, upperPart.geo, 'body', 22, true);
    addLongitudinalFibers(upperPivot, upperPart.rings, 12, -Math.PI * 0.5);

    const midPivot = new THREE.Group();
    midPivot.position.set(0, -0.33, 0);
    upperPivot.add(midPivot);

    addHoloMesh(midPivot, jointCapGeo, 'none', 24, false);
    addHoloMesh(midPivot, lowerPart.geo, 'body', 22, true);
    addLongitudinalFibers(midPivot, lowerPart.rings, 10, -Math.PI * 0.5);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.33, 0);
    midPivot.add(anklePivot);

    const pawGroup = addHoloMesh(anklePivot, pawBaseGeo, 'head', 22, true);
    pawGroup.rotation.x = 0.08;

    const pawAura = new THREE.Mesh(pawHaloGeo, pawGlowMat);
    pawAura.position.set(0, -0.028, 0.068);
    pawGroup.add(pawAura);
    pawAuras.push(pawAura);

    for (let c = 0; c < 5; c++) {
      const fan = c - 2.0;
      const offsetX = fan * 0.034;
      const forwardZ = 0.082 - Math.abs(fan) * 0.013;
      const toe = addHoloMesh(pawGroup, toeGeo, 'head', 24, false);
      toe.position.set(offsetX, -0.012, forwardZ);
      toe.rotation.y = fan * 0.08;

      const claw = new THREE.Mesh(clawGeo, fangMat);
      claw.position.set(offsetX, -0.022, forwardZ + 0.045);
      claw.rotation.y = fan * 0.08;
      pawGroup.add(claw);

      const toeFlare = new THREE.Mesh(toeFlareGeo, pawGlowMat);
      toeFlare.position.set(offsetX, -0.018, forwardZ + 0.036);
      pawGroup.add(toeFlare);
    }

    return { upperPivot, midPivot, anklePivot };
  };

  const flLeg = buildLimb(chestGroup, [-0.162, -0.02, 0.16], false);
  const frLeg = buildLimb(chestGroup, [0.162, -0.02, 0.16], false);
  const blLeg = buildLimb(pelvisGroup, [-0.118, -0.02, -0.04], true);
  const brLeg = buildLimb(pelvisGroup, [0.118, -0.02, -0.04], true);

  // ── 6. LONG ARTICULATED LION TAIL WITH PROMINENT FIBER-OPTIC TUFTED TIP ────
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.14, -0.22);
  pelvisGroup.add(tailBase);

  const tailSegRings: LoftRing[] = [
    { z: -0.28, yOffset: 0, rx: 0.026, ryTop: 0.026, ryBot: 0.026 },
    { z: 0.0, yOffset: 0, rx: 0.036, ryTop: 0.036, ryBot: 0.036 },
  ];
  const tailSegGeo = buildLoftedGeo(tailSegRings, 10, 1, 0.004);
  const tailTuftGeo = buildSculptedGeo(0.072, 2, (x, y, z) => [x * 0.88, y * 0.88, z * 2.25]);

  const tailMid = new THREE.Group();
  tailMid.position.set(0, 0, -0.28);
  const tailTip = new THREE.Group();
  tailTip.position.set(0, 0, -0.28);

  addHoloMesh(tailBase, tailSegGeo, 'body', 22, true);
  addLongitudinalFibers(tailBase, tailSegRings, 8);
  addHoloMesh(tailMid, tailSegGeo, 'body', 22, true);
  addLongitudinalFibers(tailMid, tailSegRings, 8);
  addHoloMesh(tailTip, tailSegGeo, 'body', 22, true);
  addLongitudinalFibers(tailTip, tailSegRings, 8);

  const tuft = addHoloMesh(tailTip, tailTuftGeo, 'body', 22, true);
  tuft.position.set(0, 0, -0.32);

  // Lush fiber-optic teardrop tail-tuft plume radiating at the tip
  const tuftFiberPos: number[] = [];
  const tuftFiberAlong: number[] = [];
  const tuftFiberSeed: number[] = [];
  for (let tf = 0; tf < 44; tf++) {
    const ang = (tf / 44) * Math.PI * 2;
    const rad = 0.038 + (tf % 3) * 0.018;
    const len = 0.14 + (tf % 4) * 0.035;
    const seed = srand();
    for (let k = 0; k < 5; k++) {
      const u0 = k / 5;
      const u1 = (k + 1) / 5;
      const flare0 = Math.sin(u0 * Math.PI) * rad;
      const flare1 = Math.sin(u1 * Math.PI) * rad;
      tuftFiberPos.push(
        Math.cos(ang) * flare0,
        Math.sin(ang) * flare0,
        -0.27 - u0 * len,
        Math.cos(ang) * flare1,
        Math.sin(ang) * flare1,
        -0.27 - u1 * len,
      );
      tuftFiberAlong.push(u0, u1);
      tuftFiberSeed.push(seed, seed);
    }
  }
  const tuftFiberGeo = new THREE.BufferGeometry();
  tuftFiberGeo.setAttribute('position', new THREE.Float32BufferAttribute(tuftFiberPos, 3));
  tuftFiberGeo.setAttribute('aAlong', new THREE.Float32BufferAttribute(tuftFiberAlong, 1));
  tuftFiberGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(tuftFiberSeed, 1));
  geometries.push(tuftFiberGeo);
  tailTip.add(new THREE.LineSegments(tuftFiberGeo, bodyFiberMat));

  tailMid.add(tailTip);
  tailBase.add(tailMid);

  // ── 7. SWIRLING ORBITAL CONSTELLATION STARDUST & MANE WAKE ("atrofidagi aynalayotkan zaralar") ─
  const trailCount = 1600;
  const tPos = new Float32Array(trailCount * 3);
  const tSize = new Float32Array(trailCount);
  const tSeed = new Float32Array(trailCount * 3);
  const tMode = new Float32Array(trailCount);

  for (let i = 0; i < trailCount; i++) {
    const isWake = i >= 950;
    tMode[i] = isWake ? 1.0 : 0.0;

    if (!isWake) {
      // Smooth orbital rings swirling cleanly around the lion's mane & torso
      const a = srand() * Math.PI * 2;
      const r = 0.42 + srand() * 0.44;
      tPos[i * 3] = Math.cos(a) * r;
      tPos[i * 3 + 1] = 0.18 + Math.sin(a) * r * 0.86;
      tPos[i * 3 + 2] = 0.34 - srand() * 0.82;
      tSize[i] = 0.024 + srand() * 0.042;
    } else {
      // Graceful cyan constellation wake embers flowing from mane tips & striding paws
      const a = srand() * Math.PI * 2;
      const r = 0.16 + srand() * 0.28;
      tPos[i * 3] = Math.cos(a) * r;
      tPos[i * 3 + 1] = 0.22 + Math.sin(a) * r * 0.85;
      tPos[i * 3 + 2] = 0.24 - srand() * 0.72;
      tSize[i] = 0.022 + srand() * 0.046;
    }

    tSeed[i * 3] = srand();
    tSeed[i * 3 + 1] = srand();
    tSeed[i * 3 + 2] = srand();
  }

  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  trailGeo.setAttribute('aSize', new THREE.BufferAttribute(tSize, 1));
  trailGeo.setAttribute('aSeed', new THREE.BufferAttribute(tSeed, 3));
  trailGeo.setAttribute('aMode', new THREE.BufferAttribute(tMode, 1));
  geometries.push(trailGeo);

  const trailMat = new THREE.ShaderMaterial({
    vertexShader: TRAIL_VERTEX_SHADER,
    fragmentShader: TRAIL_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uStride: { value: 0 },
      uRoar: { value: 0 },
      uMorph: { value: 0 },
      uPixelRatio: { value: 1 },
      uCursorRoot: { value: new THREE.Vector3() },
      uCursorStrength: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  localMaterials.push(trailMat);

  const trailPoints = new THREE.Points(trailGeo, trailMat);
  trailPoints.frustumCulled = false;
  trailPoints.renderOrder = 3;
  root.add(trailPoints);

  // Holographic Scanline Ring & Pre-Allocated Pool of 8 Footstep Floor Ripples
  const scanRingGeo = new THREE.RingGeometry(0.42, 0.445, 48);
  scanRingGeo.rotateX(-Math.PI / 2);
  geometries.push(scanRingGeo);
  const scanRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.28, 1.05, 1.85),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  localMaterials.push(scanRingMat);
  const scanRingMesh = new THREE.Mesh(scanRingGeo, scanRingMat);
  scanRingMesh.visible = false;
  root.add(scanRingMesh);

  const footRippleGeo = new THREE.RingGeometry(0.18, 0.24, 32);
  footRippleGeo.rotateX(-Math.PI / 2);
  geometries.push(footRippleGeo);
  interface FootRipple {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    age: number;
    active: boolean;
  }
  const footRipples: FootRipple[] = [];
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.25, 0.95, 1.85),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    localMaterials.push(mat);
    const mesh = new THREE.Mesh(footRippleGeo, mat);
    mesh.visible = false;
    mesh.position.y = -0.493;
    floorFxRoot.add(mesh);
    footRipples.push({ mesh, mat, age: 0, active: false });
  }
  const pawAnchorPositions: Array<{ leg: CyberLimbRig; lastPhaseCycle: number }> = [
    { leg: flLeg, lastPhaseCycle: -1 },
    { leg: brLeg, lastPhaseCycle: -1 },
    { leg: frLeg, lastPhaseCycle: -1 },
    { leg: blLeg, lastPhaseCycle: -1 },
  ];
  let footstepCount = 0;
  let nextFootRippleIdx = 0;
  let lastFootUpdateTime = 0;

  // ── 8. FOCUSED ELECTRIC-CYAN ROAR SHOCKWAVE ARCS (CRISP ENERGY, ZERO GREY HAZE) ─
  const waveGeo = new THREE.PlaneGeometry(0.76, 0.76);
  geometries.push(waveGeo);

  const roarRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: ringTex,
      color: i === 0 ? 0x7dd3fc : 0x0ea5e9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.position.set(0, 0.36, 0.92);
    mesh.visible = false;
    mesh.renderOrder = 5;
    root.add(mesh);
    roarRings.push({ mesh, mat, phase: i * 0.28 });
  }

  // ── 9. ROAR-TO-LOGO PARTICLE VORTEX (WORLD SPACE: ERUPTS FROM MOUTH -> FORMS UNIPRO LOGO) ─
  const roarLogoCount = 1600;
  const logoSamples = sampleUniProLogoPoints(roarLogoCount);
  const rlDummyPos = new Float32Array(roarLogoCount * 3);
  const rlTargetPos = new Float32Array(roarLogoCount * 3);
  const rlSeed = new Float32Array(roarLogoCount * 3);

  for (let i = 0; i < roarLogoCount; i++) {
    const pt = logoSamples[i];
    rlTargetPos[i * 3] = pt.x;
    rlTargetPos[i * 3 + 1] = pt.y;
    rlTargetPos[i * 3 + 2] = pt.z;

    rlSeed[i * 3] = srand();
    rlSeed[i * 3 + 1] = srand();
    rlSeed[i * 3 + 2] = srand();
  }

  const roarLogoGeo = new THREE.BufferGeometry();
  roarLogoGeo.setAttribute('position', new THREE.BufferAttribute(rlDummyPos, 3));
  roarLogoGeo.setAttribute('aTargetPos', new THREE.BufferAttribute(rlTargetPos, 3));
  roarLogoGeo.setAttribute('aSeed', new THREE.BufferAttribute(rlSeed, 3));
  geometries.push(roarLogoGeo);

  const roarLogoMat = new THREE.ShaderMaterial({
    vertexShader: ROAR_LOGO_VERTEX_SHADER,
    fragmentShader: ROAR_LOGO_FRAGMENT_SHADER,
    uniforms: {
      uMouthPos: { value: new THREE.Vector3(0, 0.36, 0.8) },
      uRoarDir: { value: new THREE.Vector3(0, 0.2, 1) },
      uTime: { value: 0 },
      uBreath: { value: 0 },
      uMorph: { value: 0 },
      uLogoLock: { value: 0 },
      uLeapCarryY: { value: 0.42 },
      uPixelRatio: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  localMaterials.push(roarLogoMat);

  const roarLogoPoints = new THREE.Points(roarLogoGeo, roarLogoMat);
  roarLogoPoints.frustumCulled = false;
  roarLogoPoints.renderOrder = 6;
  roarLogoRoot.add(roarLogoPoints);

  const _invRootMat = new THREE.Matrix4();
  const _relMat = new THREE.Matrix4();
  const _relScale = new THREE.Vector3();
  const _mouthWorld = new THREE.Vector3();
  const _headQuat = new THREE.Quaternion();
  const _roarDirWorld = new THREE.Vector3();
  const _cursorRootLocal = new THREE.Vector3();
  const _cursorHeadLocal = new THREE.Vector3();
  const _shockRootLocal = new THREE.Vector3();
  const _pawWorld = new THREE.Vector3();
  const _invHeadMat = new THREE.Matrix4();

  function spawnFootRipple(worldX: number, worldZ: number): void {
    const slot = footRipples[nextFootRippleIdx];
    nextFootRippleIdx = (nextFootRippleIdx + 1) % footRipples.length;
    slot.active = true;
    slot.age = 0;
    slot.mesh.position.set(worldX, -0.493, worldZ);
    slot.mesh.scale.setScalar(0.5);
    slot.mesh.visible = true;
    footstepCount++;
  }

  function update(
    state: SequenceState,
    bloom: BloomState,
    elapsed: number,
    scrollProgress: number,
    hoverIntensity = 0,
    scatterIntensity = 0,
    extras: WalkingLionUpdateExtras = {},
  ): void {
    const l = state.lion;
    const dt = Math.min(0.1, Math.max(0.001, elapsed - lastFootUpdateTime));
    lastFootUpdateTime = elapsed;

    const stridePhase = scrollProgress * 28 + elapsed * (1.8 + l.strideActive * 6.2);
    const pose = computeQuadrupedGait(state, stridePhase);

    root.position.set(l.posX, l.posY + pose.bounceY, l.posZ);
    root.scale.setScalar(l.scale);

    const isWireframeMode = materials.whiteMetal.wireframe;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    const ashT = l.ashDissolve;
    const solidFade = 1 - smoothstep(0.08, 0.72, ashT);
    const h = Math.max(0, Math.min(1, hoverIntensity));
    const sc = Math.max(0, Math.min(1, scatterIntensity));
    const curStrength = extras.cursorActive ?? 0;
    const shockProg = extras.shockProgress ?? 0;

    if (extras.cursorWorld && curStrength > 0.005) {
      root.updateMatrixWorld();
      _cursorRootLocal.copy(extras.cursorWorld);
      root.worldToLocal(_cursorRootLocal);
      headGroup.updateMatrixWorld();
      _invHeadMat.copy(headGroup.matrixWorld).invert();
      _cursorHeadLocal.copy(extras.cursorWorld).applyMatrix4(_invHeadMat);
    }
    if (extras.shockOriginWorld && shockProg > 0.005) {
      root.updateMatrixWorld();
      _shockRootLocal.copy(extras.shockOriginWorld);
      root.worldToLocal(_shockRootLocal);
    }

    // Periodic holographic scanline sweep head-to-paw
    const scanCycle = (elapsed % 5.5) / 5.5;
    const scanActive = scanCycle < 0.42 ? Math.sin((scanCycle / 0.42) * Math.PI) : 0;
    const scanWorldY = l.posY + 0.75 - (scanCycle / 0.42) * 1.25;

    holoCoreMat.visible = !isWireframeMode && solidFade > 0.01;
    holoCoreMat.uniforms.uHover.value = h;
    holoCoreMat.uniforms.uTime.value = elapsed;
    if (extras.cursorWorld) {
      holoCoreMat.uniforms.uCursorWorld.value.copy(extras.cursorWorld);
    }
    holoCoreMat.uniforms.uCursorActive.value = curStrength;
    holoCoreMat.uniforms.uScanY.value = scanWorldY;
    holoCoreMat.uniforms.uScanStrength.value = scanActive * l.bodyReveal * solidFade;
    holoEdgeMat.color.setRGB(
      (isWireframeMode ? 0.36 : 0.16) + h * 0.11 + sc * 0.14,
      (isWireframeMode ? 0.92 : 0.72) + h * 0.18 + sc * 0.25,
      (isWireframeMode ? 1.72 : 1.48) + h * 0.24 + sc * 0.35,
    );

    const bodyVis = l.bodyReveal * (1 - smoothstep(0.75, 0.99, ashT));
    const assembleScale = 0.88 + 0.12 * l.bodyReveal;
    bodyGroup.visible = bodyVis > 0.01;

    const showTrailNodes = bodyGroup.visible && sc > 0.015;
    for (const tm of trailNodeMeshes) {
      tm.visible = showTrailNodes;
    }

    if (bodyGroup.visible) {
      const breath = 1 + Math.sin(elapsed * 2.2) * 0.012;
      bodyGroup.scale.set(assembleScale, assembleScale * breath, assembleScale);
      holoCoreMat.uniforms.uOpacity.value = 0.90 * Math.min(1, l.bodyReveal * 1.4) * solidFade;
      holoEdgeMat.opacity = Math.min(0.85, (0.44 + h * 0.12 + sc * 0.14) * l.bodyReveal * solidFade);
      holoSubWireMat.opacity = (0.14 + h * 0.06) * l.bodyReveal * solidFade;
      noseOutlineMat.opacity = Math.min(1.0, (0.84 + h * 0.08) * l.bodyReveal * solidFade);
      whiskerMat.opacity = (0.24 + h * 0.08) * l.bodyReveal * solidFade;
      pawGlowMat.opacity = (0.45 + h * 0.09) * l.bodyReveal * solidFade;
      for (const pa of pawAuras) {
        pa.visible = l.upwardLeap < 0.22;
      }
      palateDarkMat.opacity = 0.96 * l.bodyReveal * solidFade;
      fangMat.opacity = l.bodyReveal * solidFade;

      scanRingMesh.visible = scanActive > 0.04 && solidFade > 0.1;
      if (scanRingMesh.visible) {
        scanRingMesh.position.set(0, scanWorldY - l.posY, 0);
        scanRingMat.opacity = scanActive * 0.36 * solidFade;
      }

      const nodeOp = 0.92 * l.bodyReveal;
      holoNodeBodyMat.uniforms.uNodeScale.value = 0.042 * (1 + h * 0.14);
      holoNodeBodyMat.uniforms.uOpacity.value = Math.min(1.05, nodeOp * (1 + h * 0.12));
      holoNodeBodyMat.uniforms.uPixelRatio.value = pr;
      holoNodeBodyMat.uniforms.uAsh.value = ashT;
      holoNodeBodyMat.uniforms.uScatter.value = sc;
      holoNodeBodyMat.uniforms.uTime.value = elapsed;
      holoNodeBodyMat.uniforms.uCursorLocal.value.copy(_cursorRootLocal);
      holoNodeBodyMat.uniforms.uCursorStrength.value = curStrength;
      holoNodeBodyMat.uniforms.uShockLocal.value.copy(_shockRootLocal);
      holoNodeBodyMat.uniforms.uShockProg.value = shockProg;

      holoNodeHeadMat.uniforms.uNodeScale.value = 0.023 * (1 + h * 0.12);
      holoNodeHeadMat.uniforms.uOpacity.value = Math.min(1.0, nodeOp * 0.86 * (1 + h * 0.12));
      holoNodeHeadMat.uniforms.uPixelRatio.value = pr;
      holoNodeHeadMat.uniforms.uAsh.value = ashT;
      holoNodeHeadMat.uniforms.uScatter.value = sc;
      holoNodeHeadMat.uniforms.uTime.value = elapsed;
      holoNodeHeadMat.uniforms.uCursorLocal.value.copy(_cursorHeadLocal);
      holoNodeHeadMat.uniforms.uCursorStrength.value = curStrength;
      holoNodeHeadMat.uniforms.uShockLocal.value.copy(_shockRootLocal);
      holoNodeHeadMat.uniforms.uShockProg.value = shockProg;

      if (showTrailNodes) {
        holoNodeTrailBodyMat.uniforms.uPixelRatio.value = pr;
        holoNodeTrailBodyMat.uniforms.uScatter.value = sc * l.bodyReveal * solidFade;
        holoNodeTrailBodyMat.uniforms.uTime.value = elapsed;

        holoNodeTrailHeadMat.uniforms.uPixelRatio.value = pr;
        holoNodeTrailHeadMat.uniforms.uScatter.value = sc * l.bodyReveal * solidFade;
        holoNodeTrailHeadMat.uniforms.uTime.value = elapsed;
      }

      spinePivot.rotation.x = pose.bodyPitch;
      spinePivot.rotation.z = pose.bodyRoll;
      chestGroup.rotation.x = pose.chestPitch;
      waistGroup.rotation.x = (pose.pelvisPitch + pose.chestPitch) * 0.5;
      pelvisGroup.rotation.x = pose.pelvisPitch;

      neckGroup.rotation.x = pose.neckPitch;
      headGroup.rotation.x = pose.headPitch;
      headGroup.rotation.y = pose.headYaw;
      headGroup.rotation.z = -pose.bodyRoll * 0.72;
      const jawAngle = 0.14 + Math.max(pose.jawOpen, l.roarIntensity) * 0.54;
      lowerJawPivot.rotation.x = jawAngle;
      roarMouthGlowMat.opacity = Math.min(0.75, (jawAngle - 0.12) * 1.2) * solidFade;

      flLeg.upperPivot.rotation.x = pose.flShoulder;
      flLeg.midPivot.rotation.x = pose.flElbow;
      flLeg.anklePivot.rotation.x = pose.flWrist;

      frLeg.upperPivot.rotation.x = pose.frShoulder;
      frLeg.midPivot.rotation.x = pose.frElbow;
      frLeg.anklePivot.rotation.x = pose.frWrist;

      blLeg.upperPivot.rotation.x = pose.blHip;
      blLeg.midPivot.rotation.x = pose.blKnee;
      blLeg.anklePivot.rotation.x = pose.blAnkle;

      brLeg.upperPivot.rotation.x = pose.brHip;
      brLeg.midPivot.rotation.x = pose.brKnee;
      brLeg.anklePivot.rotation.x = pose.brAnkle;

      // Spawn floor light ripples at each paw stance strike
      if (l.strideActive > 0.25 && l.upwardLeap < 0.25 && l.pounceArc < 0.4 && solidFade > 0.25) {
        const offsets = [0, -1.55, -3.05, -4.65];
        root.updateMatrixWorld();
        for (let pIdx = 0; pIdx < 4; pIdx++) {
          const ph = stridePhase + offsets[pIdx];
          const cycle = Math.floor((ph + Math.PI * 0.5) / (Math.PI * 2));
          if (pawAnchorPositions[pIdx].lastPhaseCycle !== -1 && cycle > pawAnchorPositions[pIdx].lastPhaseCycle) {
            pawAnchorPositions[pIdx].leg.anklePivot.getWorldPosition(_pawWorld);
            spawnFootRipple(_pawWorld.x, _pawWorld.z);
          }
          pawAnchorPositions[pIdx].lastPhaseCycle = cycle;
        }
      }

      tailBase.rotation.x = pose.tailBasePitch;
      tailBase.rotation.y = pose.tailSwayY;
      tailMid.rotation.x = pose.tailMidPitch;
      tailTip.rotation.x = pose.tailTipPitch;

      const maneOpacity = Math.min(0.86, (0.74 + h * 0.08) * l.bodyReveal * solidFade);
      const maneSpeed = Math.max(l.strideActive, l.pounceArc * 0.8);
      bodyFiberMat.uniforms.uTime.value = elapsed;
      bodyFiberMat.uniforms.uSpeed.value = maneSpeed;
      bodyFiberMat.uniforms.uOpacity.value = (0.44 + h * 0.12) * l.bodyReveal * solidFade;
      bodyFiberMat.uniforms.uHover.value = h;

      maneRibbonMat.uniforms.uTime.value = elapsed;
      maneRibbonMat.uniforms.uSpeed.value = maneSpeed;
      maneRibbonMat.uniforms.uRoar.value = l.roarIntensity;
      maneRibbonMat.uniforms.uMorph.value = ashT;
      maneRibbonMat.uniforms.uCursorLocal.value.copy(_cursorHeadLocal);
      maneRibbonMat.uniforms.uCursorStrength.value = curStrength;
      maneRibbonMat.uniforms.uOpacity.value = maneOpacity;

      maneMat.uniforms.uTime.value = elapsed;
      maneMat.uniforms.uSpeed.value = maneSpeed;
      maneMat.uniforms.uRoar.value = l.roarIntensity;
      maneMat.uniforms.uMorph.value = ashT;
      maneMat.uniforms.uCursorLocal.value.copy(_cursorHeadLocal);
      maneMat.uniforms.uCursorStrength.value = curStrength;
      maneMat.uniforms.uOpacity.value = (0.26 + h * 0.08) * l.bodyReveal * solidFade;

      maneStarMat.uniforms.uTime.value = elapsed;
      maneStarMat.uniforms.uSpeed.value = maneSpeed;
      maneStarMat.uniforms.uRoar.value = l.roarIntensity;
      maneStarMat.uniforms.uMorph.value = ashT;
      maneStarMat.uniforms.uScatter.value = sc;
      maneStarMat.uniforms.uOpacity.value =
        Math.min(1.02, (0.85 + h * 0.10) * l.bodyReveal * (1 - smoothstep(0.45, 0.98, ashT)));
      maneStarMat.uniforms.uPixelRatio.value = pr;
    } else {
      scanRingMesh.visible = false;
    }

    // Update active floor footstep ripples
    for (const fr of footRipples) {
      if (!fr.active) continue;
      fr.age += dt * 1.45;
      if (fr.age >= 1) {
        fr.active = false;
        fr.mesh.visible = false;
      } else {
        const s = 0.5 + fr.age * 1.65;
        fr.mesh.scale.setScalar(s);
        fr.mat.opacity = Math.sin(fr.age * Math.PI) * 0.42 * (1 - fr.age) * (1 - ashT);
      }
    }

    trailPoints.visible = bodyVis > 0.01;
    trailMat.uniforms.uTime.value = elapsed;
    trailMat.uniforms.uReveal.value = l.bodyReveal;
    trailMat.uniforms.uStride.value = Math.min(
      1.35,
      Math.max(l.strideActive, l.pounceArc * 0.85, l.upwardLeap) + sc * 0.55,
    );
    trailMat.uniforms.uRoar.value = l.roarIntensity + ashT * 0.85;
    trailMat.uniforms.uMorph.value = ashT;
    trailMat.uniforms.uPixelRatio.value = pr;
    trailMat.uniforms.uCursorRoot.value.copy(_cursorRootLocal);
    trailMat.uniforms.uCursorStrength.value = curStrength;

    const eyeVisible = l.eyeGlow > 0.01;
    eyeOnlyRoot.visible = eyeVisible;
    if (eyeVisible) {
      if (bodyGroup.visible) {
        root.updateMatrixWorld(true);
        _invRootMat.copy(root.matrixWorld).invert();
        _relMat.multiplyMatrices(_invRootMat, headEyeAnchor.matrixWorld);
        _relMat.decompose(eyeOnlyRoot.position, eyeOnlyRoot.quaternion, _relScale);
        eyeOnlyRoot.scale.setScalar(assembleScale);
      } else {
        eyeOnlyRoot.position.set(0, 0.44, 0.72);
        eyeOnlyRoot.quaternion.identity();
        eyeOnlyRoot.scale.setScalar(1);
      }

      const introPulse = extras.introLaserPulse ?? 0;
      bioLaserLines.visible = !bodyGroup.visible && introPulse > 0.01;
      if (bioLaserLines.visible) {
        bioLaserMat.uniforms.uPulse.value = introPulse;
        bioLaserMat.uniforms.uScanPos.value = (elapsed * 0.95) % 1.15;
      }

      const flashWave = Math.pow(0.5 + 0.5 * Math.sin(elapsed * 4.0), 4.0);
      const glowGain =
        (0.95 + flashWave * 0.55 + l.roarIntensity * 0.45 + h * 0.10) * (bloom.enabled ? 1.15 : 0.85);
      eyeCoreMat.color.setRGB(0.55 * glowGain, 1.65 * glowGain, 2.35 * glowGain);
      eyeCoreMat.opacity = l.eyeGlow;
      eyeFlareMat.opacity = Math.min(1.0, l.eyeGlow * (0.72 - l.bodyReveal * 0.25 + h * 0.08));

      const fs = (1.0 + flashWave * 0.35 + l.roarIntensity * 0.25 + h * 0.06) * (1 - l.bodyReveal * 0.25);
      for (const fl of eyeFlares) fl.scale.setScalar(fs);
    } else {
      bioLaserLines.visible = false;
    }

    // Roar-to-Logo Particle Vortex
    const roarParticlesActive = l.roarBreath > 0.01 && state.logoLock < 0.96;
    roarLogoRoot.visible = roarParticlesActive;
    if (roarParticlesActive) {
      root.updateMatrixWorld(true);
      throatGlow.getWorldPosition(_mouthWorld);
      headGroup.getWorldQuaternion(_headQuat);
      _roarDirWorld.set(0, 0.18, 1).applyQuaternion(_headQuat).normalize();

      const leapCarryY = (1 - smoothstep(0.45, 1.0, state.facetLock)) * 0.42;
      roarLogoMat.uniforms.uMouthPos.value.copy(_mouthWorld);
      roarLogoMat.uniforms.uRoarDir.value.copy(_roarDirWorld);
      roarLogoMat.uniforms.uTime.value = elapsed;
      roarLogoMat.uniforms.uBreath.value = l.roarBreath;
      roarLogoMat.uniforms.uMorph.value = l.roarToLogo;
      roarLogoMat.uniforms.uLogoLock.value = state.logoLock;
      roarLogoMat.uniforms.uLeapCarryY.value = leapCarryY;
      roarLogoMat.uniforms.uPixelRatio.value = pr;
    }

    const roarActive = l.roarIntensity > 0.02 || (l.roarWave > 0.02 && l.roarWave < 0.96);
    const mouthOriginY = bodyGroup.visible ? eyeOnlyRoot.position.y - 0.08 : 0.36;
    const mouthOriginZ = bodyGroup.visible ? eyeOnlyRoot.position.z + 0.24 : 0.92;
    for (let i = 0; i < roarRings.length; i++) {
      const ring = roarRings[i];
      const localProgress = (l.roarWave * 1.45 - ring.phase + elapsed * 0.15 * l.roarIntensity) % 1.0;
      const envelope =
        roarActive && l.roarWave > ring.phase * 0.4
          ? Math.sin(Math.max(0, Math.min(1, localProgress)) * Math.PI) *
            Math.max(l.roarIntensity, 1 - smoothstep(0.7, 0.96, l.roarWave))
          : 0;
      ring.mesh.visible = envelope > 0.015;
      if (ring.mesh.visible) {
        const s = 0.20 + localProgress * 0.88;
        ring.mesh.scale.setScalar(s);
        ring.mesh.position.set(0, mouthOriginY + localProgress * 0.18, mouthOriginZ + localProgress * 0.72);
        ring.mat.opacity = Math.min(0.32, envelope * (bloom.enabled ? 0.34 : 0.24));
      }
    }
  }

  return {
    root,
    roarLogoRoot,
    floorFxRoot,
    getHoverTargets: () =>
      bodyGroup.visible ? bodyHoverTargets : eyeOnlyRoot.visible ? eyeHoverTargets : emptyHoverTargets,
    getHudAnchorWorld: (out: THREE.Vector3) => {
      if (bodyGroup.visible) {
        chestGroup.getWorldPosition(out);
        out.y += 0.14;
      } else {
        eyeOnlyRoot.getWorldPosition(out);
      }
    },
    getFootstepCount: () => footstepCount,
    update,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of localMaterials) m.dispose();
      for (const t of textures) t.dispose();
      for (const r of roarRings) r.mat.dispose();
    },
  };
}
