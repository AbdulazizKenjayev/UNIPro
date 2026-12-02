import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  createHexGridTexture,
  createRadialAlphaTexture,
  createRadialShadowTexture,
} from './materials';
import type { SequenceState } from './uniproBlueprint';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();

export interface EnvironmentController {
  root: THREE.Group;
  update: (
    state: SequenceState,
    elapsed: number,
    shockProgress?: number,
    shockOriginX?: number,
    shockOriginZ?: number,
    parallaxX?: number,
    parallaxY?: number,
  ) => void;
  dispose: () => void;
}

export function createEnvironments(isSoftwareGl = false): EnvironmentController {
  const root = new THREE.Group();
  root.name = 'UniProEnvironments';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Wet-Obsidian Reflective Floor & Hexagonal PCB Overlay
  const hexTex = createHexGridTexture();
  const floorAlpha = createRadialAlphaTexture(0.15, 0.85);
  textures.push(hexTex, floorAlpha);

  const floorGeo = new THREE.CircleGeometry(12, 48);
  floorGeo.rotateX(-Math.PI / 2);
  geometries.push(floorGeo);

  let reflector: Reflector | null = null;
  if (!isSoftwareGl) {
    const mirrorGeo = new THREE.CircleGeometry(7.2, 40);
    mirrorGeo.rotateX(-Math.PI / 2);
    geometries.push(mirrorGeo);

    reflector = new Reflector(mirrorGeo, {
      clipBias: 0.003,
      textureWidth: Math.floor((window.innerWidth || 1280) * 0.5),
      textureHeight: Math.floor((window.innerHeight || 720) * 0.5),
      color: 0x16447a,
      multisample: 0,
    });
    reflector.position.y = -0.514;
    reflector.visible = false;
    root.add(reflector);
  }

  const floorUniforms = {
    uShockOrigin: { value: new THREE.Vector2(0, 0) },
    uShockProgress: { value: 0 },
  };

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x04122b,
    metalness: 0.62,
    roughness: 0.24,
    map: hexTex,
    alphaMap: floorAlpha,
    transparent: true,
    opacity: isSoftwareGl ? 0.84 : 0.64,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  floorMat.onBeforeCompile = (shader) => {
    shader.uniforms.uShockOrigin = floorUniforms.uShockOrigin;
    shader.uniforms.uShockProgress = floorUniforms.uShockProgress;
    shader.vertexShader =
      'uniform vec2 uShockOrigin;\nuniform float uShockProgress;\nvarying vec3 vFloorWorld;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 worldFl = modelMatrix * vec4(transformed, 1.0);
        vFloorWorld = worldFl.xyz;
        if (uShockProgress > 0.005 && uShockProgress < 0.995) {
          float dShock = distance(worldFl.xz, uShockOrigin);
          float wavePos = uShockProgress * 5.8;
          float band = exp(-pow((dShock - wavePos) * 2.4, 2.0));
          transformed.y += sin((dShock - wavePos) * 14.0) * band * 0.045 * (1.0 - uShockProgress);
        }
        `,
      );
    shader.fragmentShader =
      'uniform vec2 uShockOrigin;\nuniform float uShockProgress;\nvarying vec3 vFloorWorld;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        if (uShockProgress > 0.005 && uShockProgress < 0.995) {
          float dFrag = distance(vFloorWorld.xz, uShockOrigin);
          float ringR = uShockProgress * 5.8;
          float ringGlow = exp(-pow((dFrag - ringR) * 3.8, 2.0)) * (1.0 - uShockProgress);
          totalEmissiveRadiance += vec3(0.18, 0.72, 1.55) * ringGlow * 1.45;
        }
        `,
      );
  };
  materials.push(floorMat);

  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.505;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Soft radial contact shadow beneath the lion sculpture
  const shadowTex = createRadialShadowTexture();
  textures.push(shadowTex);
  const contactGeo = new THREE.CircleGeometry(1.5, 32);
  contactGeo.rotateX(-Math.PI / 2);
  geometries.push(contactGeo);

  const contactMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  materials.push(contactMat);

  const contactShadow = new THREE.Mesh(contactGeo, contactMat);
  contactShadow.position.y = -0.498;
  root.add(contactShadow);

  // Interactive Click EMP Shockwave Ring across the floor
  const shockRingGeo = new THREE.RingGeometry(0.76, 1.0, 64);
  shockRingGeo.rotateX(-Math.PI / 2);
  geometries.push(shockRingGeo);
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.32, 1.25, 2.25),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  materials.push(shockRingMat);
  const shockRingMesh = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRingMesh.position.y = -0.491;
  shockRingMesh.visible = false;
  root.add(shockRingMesh);

  // Background floating hexagonal circuit rings
  const hexRingGeo = new THREE.RingGeometry(0.28, 0.34, 6);
  geometries.push(hexRingGeo);
  const hexRingMat = new THREE.MeshBasicMaterial({
    color: 0x2563eb,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(hexRingMat);

  const hexCount = 28;
  const hexInstanced = new THREE.InstancedMesh(hexRingGeo, hexRingMat, hexCount);
  hexInstanced.frustumCulled = false;

  const hexBasePositions: Array<{ x: number; y: number; z: number; s: number; phase: number }> = [];
  for (let i = 0; i < hexCount; i++) {
    const angle = (i / hexCount) * Math.PI * 2;
    const radius = 2.6 + (i % 4) * 0.95;
    const x = Math.cos(angle) * radius * 1.45;
    const y = ((i % 5) - 2) * 0.72 + Math.sin(angle * 2) * 0.35;
    const z = -2.2 - (i % 4) * 0.9;
    const s = 0.6 + (i % 3) * 0.45;
    hexBasePositions.push({ x, y, z, s, phase: i * 0.6 });

    _pos.set(x, y, z);
    _quat.identity();
    _scale.setScalar(s);
    _mat4.compose(_pos, _quat, _scale);
    hexInstanced.setMatrixAt(i, _mat4);
  }
  hexInstanced.instanceMatrix.needsUpdate = true;
  root.add(hexInstanced);

  // 2. Education Scene (Warm Amber-Gold Orbital Rings + Orbiting Knowledge Satellites)
  const educationGroup = new THREE.Group();
  root.add(educationGroup);

  const eduMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materials.push(eduMat);

  const eduOrbitGeo = new THREE.RingGeometry(1.15, 1.175, 72);
  eduOrbitGeo.rotateX(-Math.PI / 2);
  geometries.push(eduOrbitGeo);
  const eduOrbit = new THREE.Mesh(eduOrbitGeo, eduMat);
  eduOrbit.position.y = -0.495;
  educationGroup.add(eduOrbit);

  const eduOuterGeo = new THREE.RingGeometry(2.1, 2.13, 72);
  eduOuterGeo.rotateX(-Math.PI / 2);
  geometries.push(eduOuterGeo);
  const eduOuter = new THREE.Mesh(eduOuterGeo, eduMat);
  eduOuter.position.y = -0.495;
  educationGroup.add(eduOuter);

  const eduArcGeo = new THREE.TorusGeometry(1.68, 0.008, 6, 72);
  geometries.push(eduArcGeo);
  const eduTiltedArc = new THREE.Mesh(eduArcGeo, eduMat);
  eduTiltedArc.position.set(0, 0.34, -0.45);
  eduTiltedArc.rotation.set(0.45, 0.25, 0.15);
  educationGroup.add(eduTiltedArc);

  const eduNodeGeo = new THREE.OctahedronGeometry(0.055, 0);
  geometries.push(eduNodeGeo);
  const eduNodeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.85, 1.25, 0.38),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  materials.push(eduNodeMat);
  const eduSatellites: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const sat = new THREE.Mesh(eduNodeGeo, eduNodeMat);
    educationGroup.add(sat);
    eduSatellites.push(sat);
  }

  // 3. Technology Scene (Electric-Blue Floor Circuit Tracks + Rotating Cyber Gyro Halos)
  const technologyGroup = new THREE.Group();
  root.add(technologyGroup);

  const techMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materials.push(techMat);

  const railGeo = new THREE.PlaneGeometry(0.016, 10);
  railGeo.rotateX(-Math.PI / 2);
  geometries.push(railGeo);
  const railCount = 8;
  const railInstanced = new THREE.InstancedMesh(railGeo, techMat, railCount);
  railInstanced.frustumCulled = false;

  for (let i = 0; i < railCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const tier = Math.floor(i / 2);
    const x = side * (0.95 + tier * 0.55);
    _pos.set(x, -0.495, -2.5);
    _quat.identity();
    _scale.set(1, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    railInstanced.setMatrixAt(i, _mat4);
  }
  railInstanced.instanceMatrix.needsUpdate = true;
  technologyGroup.add(railInstanced);

  const techGyroGeo = new THREE.TorusGeometry(2.05, 0.012, 8, 64, Math.PI * 1.4);
  geometries.push(techGyroGeo);
  const techGyroA = new THREE.Mesh(techGyroGeo, techMat);
  techGyroA.position.set(0, 0.36, -0.95);
  const techGyroB = new THREE.Mesh(techGyroGeo, techMat);
  techGyroB.position.set(0, 0.36, -0.95);
  techGyroB.scale.setScalar(1.22);
  technologyGroup.add(techGyroA, techGyroB);

  // 4. International Consulting Scene (Platinum-Emerald Meridian Rings + Constellation Beacon Nodes)
  const consultingGroup = new THREE.Group();
  root.add(consultingGroup);

  const consultMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materials.push(consultMat);

  const consultNodeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.55, 1.85, 1.38),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  materials.push(consultNodeMat);

  const meridianGeo = new THREE.TorusGeometry(3.25, 0.01, 8, 72);
  geometries.push(meridianGeo);
  const meridianAngles: Array<[number, number, number]> = [
    [0.42, 0.25, 0],
    [-0.48, 0.72, 0.28],
    [1.08, -0.32, 0.2],
  ];
  const meridians: THREE.Mesh[] = [];
  for (const [rx, ry, rz] of meridianAngles) {
    const ring = new THREE.Mesh(meridianGeo, consultMat);
    ring.position.z = -1.95;
    ring.rotation.set(rx, ry, rz);
    consultingGroup.add(ring);
    meridians.push(ring);
  }

  const consultBeaconGeo = new THREE.SphereGeometry(0.045, 8, 8);
  geometries.push(consultBeaconGeo);
  const consultBeacons: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(consultBeaconGeo, consultNodeMat);
    const parentRing = meridians[i % meridians.length];
    const ang = (i / 6) * Math.PI * 2;
    b.position.set(Math.cos(ang) * 3.25, Math.sin(ang) * 3.25, 0);
    parentRing.add(b);
    consultBeacons.push(b);
  }

  // 5. Multi-Layer Atmospheric Bokeh Depth Dust (foreground -> deep background parallax)
  const bokehCount = 90;
  const bokehPositions = new Float32Array(bokehCount * 3);
  const bokehBase: Array<{ x: number; y: number; z: number; depthFactor: number; phase: number; speed: number }> = [];
  const bokehColors = new Float32Array(bokehCount * 3);
  const bokehSprite = createRadialAlphaTexture(0.0, 0.72);
  textures.push(bokehSprite);

  for (let i = 0; i < bokehCount; i++) {
    // Deterministic golden-angle + layered Z placement for foreground/mid/deep parallax
    const golden = i * 2.3999632;
    const tier = i % 3;
    const z =
      tier === 0
        ? 1.05 + ((i * 17) % 13) * 0.095 // near foreground bokeh (+1.05 .. +2.2)
        : tier === 1
          ? -2.2 + ((i * 29) % 19) * 0.14 // mid-ground (-2.2 .. +0.4)
          : -6.4 + ((i * 37) % 23) * 0.16; // deep backdrop (-6.4 .. -2.7)
    const spread = tier === 0 ? 3.4 : tier === 1 ? 4.6 : 6.2;
    const x = Math.cos(golden) * (0.85 + ((i * 13) % 17) / 17) * spread * 0.68;
    const y = Math.sin(golden * 1.37) * (0.45 + ((i * 11) % 13) / 13) * 1.9 + 0.15;
    const depthFactor = tier === 0 ? 0.42 : tier === 1 ? 0.18 : 0.07;

    bokehPositions[i * 3] = x;
    bokehPositions[i * 3 + 1] = y;
    bokehPositions[i * 3 + 2] = z;
    bokehBase.push({
      x,
      y,
      z,
      depthFactor,
      phase: i * 0.71,
      speed: 0.25 + (i % 5) * 0.08,
    });

    // Subtle cool sky / pale platinum tint per particle
    const cMix = (i % 7) / 6;
    bokehColors[i * 3] = 0.25 + cMix * 0.35;
    bokehColors[i * 3 + 1] = 0.62 + cMix * 0.28;
    bokehColors[i * 3 + 2] = 0.95;
  }

  const bokehGeo = new THREE.BufferGeometry();
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPositions, 3));
  bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehColors, 3));
  geometries.push(bokehGeo);

  const bokehMat = new THREE.PointsMaterial({
    size: isSoftwareGl ? 0.14 : 0.18,
    map: bokehSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  materials.push(bokehMat);

  const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
  bokehPoints.frustumCulled = false;
  root.add(bokehPoints);

  function update(
    state: SequenceState,
    elapsed: number,
    shockProgress = 0,
    shockOriginX = 0,
    shockOriginZ = 0,
    parallaxX = 0,
    parallaxY = 0,
  ): void {
    const { education, technology, consulting, finalLogo } = state.envWeights;

    const reveal = state.lion.bodyReveal;
    const studioFade = reveal * (1 - finalLogo * 0.85);
    floorMesh.visible = studioFade > 0.02;
    floorMat.opacity = (isSoftwareGl ? 0.82 : 0.62) * studioFade;
    floorUniforms.uShockOrigin.value.set(shockOriginX, shockOriginZ);
    floorUniforms.uShockProgress.value = shockProgress;

    if (reflector) {
      reflector.visible = studioFade > 0.08 && state.lion.ashDissolve < 0.78;
    }

    contactShadow.visible = studioFade > 0.02;
    contactShadow.position.set(state.lion.posX, -0.498, state.lion.posZ);
    contactMat.opacity = 0.58 * studioFade;

    if (shockProgress > 0.005 && shockProgress < 0.995) {
      shockRingMesh.visible = true;
      shockRingMesh.position.set(shockOriginX, -0.490, shockOriginZ);
      const s = 0.25 + shockProgress * 5.8;
      shockRingMesh.scale.setScalar(s);
      shockRingMat.opacity = Math.sin(shockProgress * Math.PI) * 0.72 * (1 - shockProgress * 0.35);
    } else {
      shockRingMesh.visible = false;
    }

    const hexAlpha = (reveal * 0.09 + state.traceBuild * 0.06) * (1 - finalLogo * 0.45);
    hexInstanced.visible = hexAlpha > 0.01;
    hexRingMat.opacity = hexAlpha;

    if (hexInstanced.visible) {
      for (let i = 0; i < hexCount; i++) {
        const b = hexBasePositions[i];
        _pos.set(b.x, b.y + Math.sin(elapsed * 0.45 + b.phase) * 0.06, b.z);
        _euler.set(0, 0, elapsed * 0.04 * (i % 2 === 0 ? 1 : -1));
        _quat.setFromEuler(_euler);
        _scale.setScalar(b.s);
        _mat4.compose(_pos, _quat, _scale);
        hexInstanced.setMatrixAt(i, _mat4);
      }
      hexInstanced.instanceMatrix.needsUpdate = true;
    }

    // Education environment visibility & warm amber orbiting satellites
    educationGroup.visible = education > 0.01;
    if (educationGroup.visible) {
      eduMat.opacity = education * 0.30;
      eduNodeMat.opacity = education * 0.78;
      educationGroup.rotation.y = elapsed * 0.06;
      eduTiltedArc.rotation.z = elapsed * 0.14;
      for (let i = 0; i < eduSatellites.length; i++) {
        const a = elapsed * 0.48 + (i / eduSatellites.length) * Math.PI * 2;
        const r = 1.68;
        eduSatellites[i].position.set(
          Math.cos(a) * r,
          0.34 + Math.sin(a * 1.5) * 0.42,
          -0.45 + Math.sin(a) * r * 0.75,
        );
        eduSatellites[i].rotation.y = elapsed * 1.2 + i;
      }
    } else {
      eduNodeMat.opacity = 0;
    }

    // Technology environment visibility, forward circuit pulse & cyan gyro rings
    technologyGroup.visible = technology > 0.01;
    if (technologyGroup.visible) {
      techMat.opacity = technology * 0.27;
      railInstanced.position.z = ((elapsed * 1.4) % 2.5) - 1.25;
      techGyroA.rotation.z = elapsed * 0.55;
      techGyroA.rotation.x = 0.28 + Math.sin(elapsed * 0.4) * 0.12;
      techGyroB.rotation.z = -elapsed * 0.42;
      techGyroB.rotation.y = elapsed * 0.30;
    }

    // Consulting environment visibility & emerald-platinum meridian constellation
    consultingGroup.visible = consulting > 0.01;
    if (consultingGroup.visible) {
      consultMat.opacity = consulting * 0.22;
      consultNodeMat.opacity = consulting * 0.72;
      meridians[0].rotation.y = elapsed * 0.12;
      meridians[1].rotation.x = -0.55 + elapsed * 0.09;
      meridians[2].rotation.z = elapsed * 0.07;
    } else {
      consultNodeMat.opacity = 0;
    }

    // Multi-layer bokeh dust visibility & subtle parallax drift
    const bokehAlpha = Math.max(reveal * 0.30, state.traceBuild * 0.22) * (1 - finalLogo * 0.55);
    bokehPoints.visible = bokehAlpha > 0.01;
    if (bokehPoints.visible) {
      bokehMat.opacity = bokehAlpha;
      const posAttr = bokehGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < bokehCount; i++) {
        const b = bokehBase[i];
        arr[i * 3] = b.x + Math.sin(elapsed * b.speed + b.phase) * 0.12 - parallaxX * b.depthFactor;
        arr[i * 3 + 1] = b.y + Math.cos(elapsed * b.speed * 0.8 + b.phase) * 0.09 - parallaxY * b.depthFactor * 0.7;
      }
      posAttr.needsUpdate = true;
    }
  }

  return {
    root,
    update,
    dispose: () => {
      if (reflector) reflector.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

