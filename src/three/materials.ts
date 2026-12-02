import * as THREE from 'three';
import type { FinishPreset } from './uniproBlueprint';

export interface LionMaterialSet {
  whiteMetal: THREE.MeshPhysicalMaterial;
  chassisMetal: THREE.MeshStandardMaterial;
  blueCrystal: THREE.MeshPhysicalMaterial;
  emissiveTrace: THREE.MeshStandardMaterial;
  pathwayAura: THREE.MeshBasicMaterial;
  eyeMaterial: THREE.MeshPhysicalMaterial;
  nodeBezel: THREE.MeshPhysicalMaterial;
  nodeRing: THREE.MeshPhysicalMaterial;
  pulseBead: THREE.MeshBasicMaterial;
  finalLogoPlane: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function createBrushedMetalRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal micro-brushed striations for realistic specular anisotropy
  for (let y = 0; y < 256; y++) {
    const lum = 180 + Math.floor(Math.sin(y * 0.7) * 18 + (Math.random() - 0.5) * 28);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createHexGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Faint geometric PCB traces & hexagons inspired by the UniPro logo backdrop
  ctx.strokeStyle = 'rgba(110, 185, 255, 0.14)';
  ctx.lineWidth = 1.5;

  const drawHex = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  };

  drawHex(128, 128, 52);
  drawHex(128, 128, 34);
  drawHex(384, 256, 62);
  drawHex(384, 256, 42);
  drawHex(220, 410, 48);

  // Subtle PCB orthogonal/45-degree lines
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.12)';
  ctx.beginPath();
  ctx.moveTo(20, 90);
  ctx.lineTo(90, 90);
  ctx.lineTo(130, 50);
  ctx.lineTo(260, 50);

  ctx.moveTo(310, 120);
  ctx.lineTo(390, 120);
  ctx.lineTo(440, 170);
  ctx.lineTo(490, 170);

  ctx.moveTo(60, 340);
  ctx.lineTo(150, 340);
  ctx.lineTo(190, 380);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0, 'rgba(2, 10, 28, 0.72)');
  grad.addColorStop(0.55, 'rgba(4, 18, 48, 0.35)');
  grad.addColorStop(1, 'rgba(4, 18, 48, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRadialAlphaTexture(innerRadiusRatio: number, outerRadiusRatio: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    128,
    128,
    128 * innerRadiusRatio,
    128,
    128,
    128 * outerRadiusRatio,
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.7, '#b0b0b0');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createLionMaterials(isSoftwareGl: boolean, maxAnisotropy: number): LionMaterialSet {
  const brushedTex = createBrushedMetalRoughnessTexture();
  brushedTex.anisotropy = maxAnisotropy;

  const whiteMetal = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    metalness: 0.88,
    roughness: 0.16,
    roughnessMap: brushedTex,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    anisotropy: isSoftwareGl ? 0 : 0.65,
    envMapIntensity: 1.35,
  });

  const chassisMetal = new THREE.MeshStandardMaterial({
    color: 0x0b2554,
    metalness: 0.62,
    roughness: 0.46,
    envMapIntensity: 0.9,
  });

  const blueCrystal = new THREE.MeshPhysicalMaterial({
    color: 0x1668e8,
    emissive: 0x072b75,
    emissiveIntensity: 0.52,
    metalness: 0.14,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.64,
    envMapIntensity: 1.45,
  });

  const emissiveTrace = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.35,
    metalness: 0.1,
    roughness: 0.15,
    transparent: true,
    opacity: 0.98,
    toneMapped: false,
  });

  const pathwayAura = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const eyeMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.45,
    metalness: 0.25,
    roughness: 0.1,
    clearcoat: 1.0,
    envMapIntensity: 1.4,
  });

  const nodeBezel = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    metalness: 0.9,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.4,
  });

  const nodeRing = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x1d7bff,
    emissiveIntensity: 1.4,
    metalness: 0.15,
    roughness: 0.14,
    transparent: true,
    opacity: 0.92,
  });

  const pulseBead = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.4, 2.2, 2.8),
    transparent: true,
    opacity: 0.98,
    toneMapped: false,
  });

  const logoLoader = new THREE.TextureLoader();
  const logoTexture = logoLoader.load('/assets/aistudio/IMG_20261116_092638_269_1726974b.jpg');
  logoTexture.colorSpace = THREE.SRGBColorSpace;
  logoTexture.anisotropy = maxAnisotropy;

  const logoVignette = createRadialAlphaTexture(0.58, 0.98);

  const finalLogoPlane = new THREE.MeshBasicMaterial({
    map: logoTexture,
    alphaMap: logoVignette,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const textures = [brushedTex, logoTexture, logoVignette];

  return {
    whiteMetal,
    chassisMetal,
    blueCrystal,
    emissiveTrace,
    pathwayAura,
    eyeMaterial,
    nodeBezel,
    nodeRing,
    pulseBead,
    finalLogoPlane,
    textures,
    dispose: () => {
      whiteMetal.dispose();
      chassisMetal.dispose();
      blueCrystal.dispose();
      emissiveTrace.dispose();
      pathwayAura.dispose();
      eyeMaterial.dispose();
      nodeBezel.dispose();
      nodeRing.dispose();
      pulseBead.dispose();
      finalLogoPlane.dispose();
      textures.forEach((t) => t.dispose());
    },
  };
}

export function applyFinishPreset(
  materials: LionMaterialSet,
  preset: FinishPreset,
  isSoftwareGl: boolean,
): void {
  if (preset === 'metallic') {
    materials.whiteMetal.color.setHex(0xffffff);
    materials.whiteMetal.metalness = 0.88;
    materials.whiteMetal.roughness = 0.16;
    materials.whiteMetal.wireframe = false;
    materials.blueCrystal.color.setHex(0x1668e8);
    materials.blueCrystal.emissive.setHex(0x072b75);
    materials.blueCrystal.emissiveIntensity = 0.5;
    materials.blueCrystal.opacity = isSoftwareGl ? 0.56 : 0.92;
    materials.emissiveTrace.emissiveIntensity = 1.35;
  } else if (preset === 'sapphire') {
    materials.whiteMetal.color.setHex(0xdbeafe);
    materials.whiteMetal.metalness = 0.96;
    materials.whiteMetal.roughness = 0.09;
    materials.whiteMetal.wireframe = false;
    materials.blueCrystal.color.setHex(0x0b4fd6);
    materials.blueCrystal.emissive.setHex(0x083ea8);
    materials.blueCrystal.emissiveIntensity = 0.85;
    materials.blueCrystal.opacity = isSoftwareGl ? 0.7 : 0.96;
    materials.emissiveTrace.emissiveIntensity = 1.85;
  } else {
    // Blueprint schematic finish
    materials.whiteMetal.color.setHex(0x93c5fd);
    materials.whiteMetal.metalness = 0.35;
    materials.whiteMetal.roughness = 0.32;
    materials.whiteMetal.wireframe = true;
    materials.blueCrystal.color.setHex(0x1e40af);
    materials.blueCrystal.emissive.setHex(0x1d4ed8);
    materials.blueCrystal.emissiveIntensity = 0.65;
    materials.blueCrystal.opacity = 0.3;
    materials.emissiveTrace.emissiveIntensity = 2.0;
  }
}
