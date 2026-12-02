import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';

export interface MotionBlurInput {
  scrollSpeed: number;
  screenVelX: number;
  screenVelY: number;
  pounceArc: number;
  upwardLeap: number;
  strideActive: number;
  logoLock: number;
  isPaused: boolean;
}

export interface MotionBlurParams {
  velX: number;
  velY: number;
  radialStrength: number;
  trailDamp: number;
  intensity: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeMotionBlurParams(input: MotionBlurInput): MotionBlurParams {
  if (input.isPaused) {
    return { velX: 0, velY: 0, radialStrength: 0, trailDamp: 0, intensity: 0 };
  }

  const logoFade = 1 - clamp((input.logoLock - 0.72) / 0.24, 0, 1);
  const scrollActivity = clamp(input.scrollSpeed * 1.15, 0, 1);
  const kineticBurst = clamp(
    input.pounceArc * 0.65 + input.upwardLeap * 0.85 + input.strideActive * 0.16 * scrollActivity,
    0,
    1,
  );

  const intensity = clamp((scrollActivity * 0.85 + kineticBurst * 0.55) * logoFade, 0, 1);
  if (intensity < 0.01) {
    return { velX: 0, velY: 0, radialStrength: 0, trailDamp: 0, intensity: 0 };
  }

  const velGain = (0.45 + scrollActivity * 1.35 + input.upwardLeap * 0.45) * logoFade;
  const velX = clamp(-input.screenVelX * velGain, -0.055, 0.055);
  const velY = clamp(-input.screenVelY * velGain, -0.055, 0.055);
  const radialStrength = clamp(
    (scrollActivity * 0.020 + input.pounceArc * 0.016 + input.upwardLeap * 0.024) * logoFade,
    0,
    0.042,
  );
  const trailDamp = clamp(
    (scrollActivity * 0.56 + input.upwardLeap * 0.28 + input.pounceArc * 0.22) * logoFade,
    0,
    0.72,
  );

  return { velX, velY, radialStrength, trailDamp, intensity };
}

const MOTION_BLUR_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MOTION_BLUR_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tPrev;
  uniform vec2 uVelocity;
  uniform vec2 uCenter;
  uniform float uRadialStrength;
  uniform float uTrailDamp;
  uniform float uHasHistory;
  uniform float uChromatic;
  varying vec2 vUv;

  void main() {
    vec2 toEdge = vUv - uCenter;
    float edgeDist = length(toEdge);
    vec2 radialDir = edgeDist > 0.0001
      ? (toEdge / edgeDist) * smoothstep(0.04, 0.62, edgeDist)
      : vec2(0.0);
    vec2 totalVel = uVelocity + radialDir * uRadialStrength;

    vec4 centerSample = texture2D(tDiffuse, vUv);
    vec4 accum = centerSample * 0.24;
    float totalWeight = 0.24;

    if (dot(totalVel, totalVel) > 0.000001) {
      for (int i = -4; i <= 4; i++) {
        if (i == 0) continue;
        float fi = float(i) / 4.0;
        float w = (1.0 - abs(fi) * 0.70) * 0.095;
        vec2 sampleUv = clamp(vUv + totalVel * fi, vec2(0.001), vec2(0.999));
        accum += texture2D(tDiffuse, sampleUv) * w;
        totalWeight += w;
      }
    }

    vec4 blurred = accum / totalWeight;

    if (uChromatic > 0.005) {
      vec2 prismOffset = radialDir * (uChromatic * 0.013);
      float rShift = texture2D(tDiffuse, clamp(vUv + prismOffset, vec2(0.001), vec2(0.999))).r;
      float bShift = texture2D(tDiffuse, clamp(vUv - prismOffset, vec2(0.001), vec2(0.999))).b;
      blurred.r = mix(blurred.r, rShift, clamp(uChromatic * 0.88, 0.0, 1.0));
      blurred.b = mix(blurred.b, bShift, clamp(uChromatic * 0.88, 0.0, 1.0));
    }

    if (uHasHistory > 0.5 && uTrailDamp > 0.005) {
      vec4 prev = texture2D(tPrev, vUv);
      float prevLum = dot(prev.rgb, vec3(0.2126, 0.7152, 0.0722));
      float streakMask = smoothstep(0.04, 0.34, prevLum);
      vec3 trailPeak = max(blurred.rgb, prev.rgb * 0.94);
      vec3 trailMix = mix(blurred.rgb, trailPeak, uTrailDamp * streakMask);
      blurred.rgb = mix(blurred.rgb, mix(blurred.rgb, prev.rgb, uTrailDamp * 0.36), 0.32);
      blurred.rgb = max(blurred.rgb, trailMix);
    }

    gl_FragColor = blurred;
  }
`;

export class MotionBlurPass extends Pass {
  private readonly _blurMaterial: THREE.ShaderMaterial;
  private readonly _copyMaterial: THREE.ShaderMaterial;
  private _compTarget: THREE.WebGLRenderTarget;
  private _prevTarget: THREE.WebGLRenderTarget;
  private readonly _compQuad: FullScreenQuad;
  private readonly _copyQuad: FullScreenQuad;
  private _hasHistory = false;

  constructor(width: number, height: number) {
    super();

    this._blurMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tPrev: { value: null },
        uVelocity: { value: new THREE.Vector2(0, 0) },
        uCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uRadialStrength: { value: 0 },
        uTrailDamp: { value: 0 },
        uHasHistory: { value: 0 },
        uChromatic: { value: 0 },
      },
      vertexShader: MOTION_BLUR_VERTEX_SHADER,
      fragmentShader: MOTION_BLUR_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });

    this._copyMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
      vertexShader: CopyShader.vertexShader,
      fragmentShader: CopyShader.fragmentShader,
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
    });

    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
      depthBuffer: false,
    };

    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this._compTarget = new THREE.WebGLRenderTarget(w, h, rtOpts);
    this._prevTarget = new THREE.WebGLRenderTarget(w, h, rtOpts);

    this._compQuad = new FullScreenQuad(this._blurMaterial);
    this._copyQuad = new FullScreenQuad(this._copyMaterial);
  }

  public setMotion(
    params: MotionBlurParams,
    centerU: number,
    centerV: number,
    chromaticAmount = 0,
  ): void {
    this._blurMaterial.uniforms.uVelocity.value.set(params.velX, params.velY);
    this._blurMaterial.uniforms.uCenter.value.set(
      clamp(centerU, 0.05, 0.95),
      clamp(centerV, 0.05, 0.95),
    );
    this._blurMaterial.uniforms.uRadialStrength.value = params.radialStrength;
    this._blurMaterial.uniforms.uTrailDamp.value = params.trailDamp;
    this._blurMaterial.uniforms.uChromatic.value = clamp(chromaticAmount, 0, 1);
  }

  public resetHistory(): void {
    this._hasHistory = false;
    this._blurMaterial.uniforms.uHasHistory.value = 0;
  }

  public override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    this._blurMaterial.uniforms.tDiffuse.value = readBuffer.texture;
    this._blurMaterial.uniforms.tPrev.value = this._prevTarget.texture;
    this._blurMaterial.uniforms.uHasHistory.value = this._hasHistory ? 1 : 0;

    renderer.setRenderTarget(this._compTarget);
    this._compQuad.render(renderer);

    this._copyMaterial.uniforms.tDiffuse.value = this._compTarget.texture;
    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
      this._copyQuad.render(renderer);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear();
      this._copyQuad.render(renderer);
    }

    const tmp = this._prevTarget;
    this._prevTarget = this._compTarget;
    this._compTarget = tmp;
    this._hasHistory = true;
  }

  public override setSize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this._compTarget.setSize(w, h);
    this._prevTarget.setSize(w, h);
    this.resetHistory();
  }

  public override dispose(): void {
    this._compTarget.dispose();
    this._prevTarget.dispose();
    this._blurMaterial.dispose();
    this._copyMaterial.dispose();
    this._compQuad.dispose();
    this._copyQuad.dispose();
  }
}
