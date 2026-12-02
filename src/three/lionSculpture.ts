import * as THREE from 'three';
import {
  EYE_WEDGE_RIGHT,
  buildArmorFacets,
  buildNodeSpecs,
  buildTraceSpecs,
  computeNodeActivation,
  smoothstep,
  type BloomState,
  type NodeSpec,
  type SequenceState,
  type TraceSegmentSpec,
  type Vec2,
} from './uniproBlueprint';
import type { LionMaterialSet } from './materials';

const _topColor = new THREE.Color(0x7ac3ff);
const _midColor = new THREE.Color(0xd2e9ff);
const _botColor = new THREE.Color(0xffffff);
const _tmpColor = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

/**
 * Applies the exact vertical electric-blue-to-pure-white gradient of the UniPro logo
 * to geometry vertex colors so PBR white metal matches the uploaded reference palette.
 */
function applyVerticalLogoGradient(geometry: THREE.BufferGeometry): void {
  const posAttr = geometry.attributes.position;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const y = posAttr.getY(i);
    // Map normalized y (-0.95..+0.95) to 0..1 (0 = bottom white, 1 = top icy blue)
    const t = Math.max(0, Math.min(1, (y + 0.95) / 1.9));
    if (t < 0.5) {
      _tmpColor.copy(_botColor).lerp(_midColor, t * 2);
    } else {
      _tmpColor.copy(_midColor).lerp(_topColor, (t - 0.5) * 2);
    }
    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Builds a mitered 2D polygon ribbon around a polyline so ExtrudeGeometry produces
 * crisp, continuous beveled PCB traces with zero corner gaps.
 */
function buildPolylineShape(points: Vec2[], halfWidth: number): THREE.Shape {
  const leftPts: THREE.Vector2[] = [];
  const rightPts: THREE.Vector2[] = [];

  for (let i = 0; i < points.length; i++) {
    const curr = points[i];
    let dx = 0;
    let dy = 0;

    if (i === 0) {
      dx = points[1][0] - curr[0];
      dy = points[1][1] - curr[1];
    } else if (i === points.length - 1) {
      dx = curr[0] - points[i - 1][0];
      dy = curr[1] - points[i - 1][1];
    } else {
      const d1x = curr[0] - points[i - 1][0];
      const d1y = curr[1] - points[i - 1][1];
      const l1 = Math.hypot(d1x, d1y) || 1;
      const d2x = points[i + 1][0] - curr[0];
      const d2y = points[i + 1][1] - curr[1];
      const l2 = Math.hypot(d2x, d2y) || 1;
      dx = d1x / l1 + d2x / l2;
      dy = d1y / l1 + d2y / l2;
    }

    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    // Miter compensation for 45/90-degree bends
    let miterScale = 1;
    if (i > 0 && i < points.length - 1) {
      const d1x = curr[0] - points[i - 1][0];
      const d1y = curr[1] - points[i - 1][1];
      const l1 = Math.hypot(d1x, d1y) || 1;
      const n1x = -d1y / l1;
      const n1y = d1x / l1;
      const dot = Math.max(0.45, nx * n1x + ny * n1y);
      miterScale = Math.min(1.6, 1 / dot);
    }

    const w = halfWidth * miterScale;
    leftPts.push(new THREE.Vector2(curr[0] + nx * w, curr[1] + ny * w));
    rightPts.push(new THREE.Vector2(curr[0] - nx * w, curr[1] - ny * w));
  }

  const shape = new THREE.Shape();
  shape.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) {
    shape.lineTo(leftPts[i].x, leftPts[i].y);
  }
  for (let i = rightPts.length - 1; i >= 0; i--) {
    shape.lineTo(rightPts[i].x, rightPts[i].y);
  }
  shape.closePath();
  return shape;
}

interface AnimatedTracePart {
  spec: TraceSegmentSpec;
  group: THREE.Group;
  metallicMesh: THREE.Mesh;
  chassisMesh: THREE.Mesh;
  glowStrip: THREE.Mesh;
  auraStrip: THREE.Mesh;
  anchorX: number;
  anchorY: number;
  disassembleOffset: THREE.Vector3;
  disassembleRot: THREE.Euler;
}

interface AnimatedNodePart {
  spec: NodeSpec;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  disassembleOffset: THREE.Vector3;
}

interface AnimatedFacetPart {
  mesh: THREE.Mesh;
  baseZ: number;
  baseTiltX: number;
  baseTiltY: number;
  disassembleOffset: THREE.Vector3;
  disassembleRot: THREE.Euler;
}

interface PulseTrack {
  trace: TraceSegmentSpec;
  totalLength: number;
  segmentLengths: number[];
  phaseOffset: number;
  speed: number;
}

export interface LionSculptureController {
  root: THREE.Group;
  update: (state: SequenceState, bloom: BloomState, elapsed: number, hoverIntensity?: number) => void;
  dispose: () => void;
}

export function createLionSculpture(materials: LionMaterialSet): LionSculptureController {
  const root = new THREE.Group();
  root.name = 'UniProLionSculpture';

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

  const traces = buildTraceSpecs();
  const nodes = buildNodeSpecs();
  const facets = buildArmorFacets();

  // 1. Translucent Electric-Blue Crystalline Facets (Background Depth Layer)
  const facetParts: AnimatedFacetPart[] = [];
  const facetGroup = new THREE.Group();
  root.add(facetGroup);

  for (let i = 0; i < facets.length; i++) {
    const f = facets[i];
    const shape = new THREE.Shape();
    shape.moveTo(f.polygon[0][0], f.polygon[0][1]);
    for (let p = 1; p < f.polygon.length; p++) {
      shape.lineTo(f.polygon[p][0], f.polygon[p][1]);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: f.depth,
      curveSegments: 4,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 1,
    });
    geo.translate(0, 0, -f.depth * 0.5);
    geometriesToDispose.push(geo);

    const mesh = new THREE.Mesh(geo, materials.blueCrystal);
    mesh.position.z = f.zOffset;
    mesh.rotation.x = f.tiltAngleX ?? 0;
    mesh.rotation.y = f.tiltAngleY ?? 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    facetGroup.add(mesh);

    const angle = (i / facets.length) * Math.PI * 2 + 0.4;
    facetParts.push({
      mesh,
      baseZ: f.zOffset,
      baseTiltX: f.tiltAngleX ?? 0,
      baseTiltY: f.tiltAngleY ?? 0,
      disassembleOffset: new THREE.Vector3(Math.cos(angle) * 0.75, Math.sin(angle) * 0.55, -0.9 - (i % 3) * 0.35),
      disassembleRot: new THREE.Euler((i % 2 === 0 ? 1 : -1) * 0.45, ((i % 3) - 1) * 0.5, 0.25),
    });
  }

  // 2. Dimensional 3D Metallic Circuit Traces + Recessed Cobalt Carrier Ribs
  const traceParts: AnimatedTracePart[] = [];
  const traceGroup = new THREE.Group();
  root.add(traceGroup);

  for (let i = 0; i < traces.length; i++) {
    const spec = traces[i];
    const shape = buildPolylineShape(spec.points, spec.width * 0.5);

    // Primary polished white metallic beveled trace
    const metalGeo = new THREE.ExtrudeGeometry(shape, {
      depth: spec.depth,
      curveSegments: 4,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.009,
      bevelSegments: 1,
    });
    metalGeo.translate(0, 0, -spec.depth * 0.5);
    applyVerticalLogoGradient(metalGeo);
    geometriesToDispose.push(metalGeo);

    // Recessed structural carrier rib (matte dark cobalt, slightly wider & deeper behind metal)
    const chassisShape = buildPolylineShape(spec.points, spec.width * 0.64);
    const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
      depth: spec.depth * 0.9,
      curveSegments: 4,
      bevelEnabled: false,
    });
    chassisGeo.translate(0, 0, -spec.depth * 0.85);
    geometriesToDispose.push(chassisGeo);

    // Inner glowing electronic pathway strip
    const glowShape = buildPolylineShape(spec.points, spec.width * 0.22);
    const glowGeo = new THREE.ExtrudeGeometry(glowShape, {
      depth: 0.018,
      curveSegments: 4,
      bevelEnabled: false,
    });
    glowGeo.translate(0, 0, spec.depth * 0.48);
    geometriesToDispose.push(glowGeo);

    // Outer soft additive bloom sheath around the electronic pathway
    const auraShape = buildPolylineShape(spec.points, spec.width * 0.54);
    const auraGeo = new THREE.ShapeGeometry(auraShape);
    auraGeo.translate(0, 0, spec.depth * 0.56);
    geometriesToDispose.push(auraGeo);

    // Anchor at midpoint of polyline so scaling/formation radiates cleanly
    let sumX = 0;
    let sumY = 0;
    for (const [px, py] of spec.points) {
      sumX += px;
      sumY += py;
    }
    const cx = sumX / spec.points.length;
    const cy = sumY / spec.points.length;

    // Shift geometries around local centroid so scale & disassembly rotate from part center
    metalGeo.translate(-cx, -cy, 0);
    chassisGeo.translate(-cx, -cy, 0);
    glowGeo.translate(-cx, -cy, 0);
    auraGeo.translate(-cx, -cy, 0);

    const group = new THREE.Group();
    group.position.set(cx, cy, spec.zOffset);

    const metallicMesh = new THREE.Mesh(metalGeo, materials.whiteMetal);
    metallicMesh.castShadow = true;
    metallicMesh.receiveShadow = true;

    const chassisMesh = new THREE.Mesh(chassisGeo, materials.chassisMetal);
    chassisMesh.castShadow = true;

    const glowStrip = new THREE.Mesh(glowGeo, materials.emissiveTrace);
    const auraStrip = new THREE.Mesh(auraGeo, materials.pathwayAura);

    group.add(chassisMesh, metallicMesh, glowStrip, auraStrip);
    traceGroup.add(group);

    const radialLen = Math.hypot(cx, cy) || 0.2;
    const dirX = cx / radialLen;
    const dirY = cy / radialLen;
    const zPush = (spec.isFaceCore ? 0.65 : 0.3) + ((i % 5) - 2) * 0.22;

    traceParts.push({
      spec,
      group,
      metallicMesh,
      chassisMesh,
      glowStrip,
      auraStrip,
      anchorX: cx,
      anchorY: cy,
      disassembleOffset: new THREE.Vector3(dirX * (0.65 + (i % 3) * 0.22), dirY * (0.55 + (i % 4) * 0.18), zPush),
      disassembleRot: new THREE.Euler(
        ((i % 3) - 1) * 0.38,
        (cx >= 0 ? 1 : -1) * 0.42,
        ((i % 2) * 2 - 1) * 0.25,
      ),
    });
  }

  // 3. Geometric Predator Eyes (Right & Left)
  const eyeGroup = new THREE.Group();
  root.add(eyeGroup);
  const eyeMeshes: THREE.Mesh[] = [];

  for (const sign of [1, -1]) {
    const pts = sign === 1 ? EYE_WEDGE_RIGHT : [...EYE_WEDGE_RIGHT].reverse().map(([x, y]) => [-x, y] as const);
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
    shape.closePath();

    const eyeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    eyeGeo.translate(0, 0, -0.04);
    geometriesToDispose.push(eyeGeo);

    const eyeMesh = new THREE.Mesh(eyeGeo, materials.eyeMaterial);
    eyeMesh.position.z = 0.24;
    eyeGroup.add(eyeMesh);
    eyeMeshes.push(eyeMesh);
  }

  // 4. 60 Composite 3-Part Circular Electronic Nodes (Bezel + Blue Ring + Luminous Core)
  const nodeGroup = new THREE.Group();
  root.add(nodeGroup);

  const sharedBezelGeo = new THREE.CylinderGeometry(1.0, 1.08, 0.095, 16);
  sharedBezelGeo.rotateX(Math.PI / 2);
  // Apply white/cyan vertex gradient base to shared bezel so vertexColors works cleanly
  applyVerticalLogoGradient(sharedBezelGeo);
  geometriesToDispose.push(sharedBezelGeo);

  const sharedRingGeo = new THREE.TorusGeometry(0.76, 0.14, 6, 16);
  geometriesToDispose.push(sharedRingGeo);

  const sharedCoreGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.11, 14);
  sharedCoreGeo.rotateX(Math.PI / 2);
  geometriesToDispose.push(sharedCoreGeo);

  const sharedHaloGeo = new THREE.CircleGeometry(1.55, 14);
  geometriesToDispose.push(sharedHaloGeo);

  const nodeParts: AnimatedNodePart[] = [];

  for (let i = 0; i < nodes.length; i++) {
    const spec = nodes[i];
    const g = new THREE.Group();
    g.position.set(spec.x, spec.y, spec.zOffset);
    g.scale.setScalar(spec.radius);

    const bezel = new THREE.Mesh(sharedBezelGeo, materials.nodeBezel);
    bezel.castShadow = true;

    const ring = new THREE.Mesh(sharedRingGeo, materials.nodeRing);
    ring.position.z = 0.04;

    // Color-matched core per vertical coordinate (blue at top crown -> pure white at bottom beard)
    const tGrad = Math.max(0, Math.min(1, (spec.y + 0.95) / 1.9));
    const baseHex = _tmpColor.copy(_botColor).lerp(_topColor, tGrad).clone();

    const coreMat = new THREE.MeshStandardMaterial({
      color: baseHex,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.25,
    });
    materialsToDispose.push(coreMat);

    const coreMesh = new THREE.Mesh(sharedCoreGeo, coreMat);
    coreMesh.position.z = 0.015;

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materialsToDispose.push(haloMat);

    const haloMesh = new THREE.Mesh(sharedHaloGeo, haloMat);
    haloMesh.position.z = 0.075;

    g.add(bezel, ring, coreMesh, haloMesh);
    nodeGroup.add(g);

    const radial = Math.hypot(spec.x, spec.y) || 0.2;
    nodeParts.push({
      spec,
      group: g,
      coreMesh,
      coreMat,
      haloMesh,
      haloMat,
      disassembleOffset: new THREE.Vector3(
        (spec.x / radial) * (0.85 + (i % 4) * 0.18),
        (spec.y / radial) * (0.75 + (i % 3) * 0.2),
        0.55 + ((i % 5) - 2) * 0.28,
      ),
    });
  }

  // 5. Animated Electronic Data Pulse Beads along Mane & Face Circuit Pathways
  const pulseTracks: PulseTrack[] = traces.map((trace, idx) => {
    const segLens: number[] = [];
    let total = 0;
    for (let s = 0; s < trace.points.length - 1; s++) {
      const len = Math.hypot(
        trace.points[s + 1][0] - trace.points[s][0],
        trace.points[s + 1][1] - trace.points[s][1],
      );
      segLens.push(len);
      total += len;
    }
    return {
      trace,
      totalLength: total || 1,
      segmentLengths: segLens,
      phaseOffset: (idx * 0.19) % 1,
      speed: 0.35 + (idx % 4) * 0.09,
    };
  });

  const pulseGeo = new THREE.SphereGeometry(0.017, 8, 8);
  geometriesToDispose.push(pulseGeo);
  const pulseCount = pulseTracks.length * 2;
  const pulseInstanced = new THREE.InstancedMesh(pulseGeo, materials.pulseBead, pulseCount);
  pulseInstanced.frustumCulled = false;
  root.add(pulseInstanced);

  // 6. Exact Reference Logo Reconstruction Plane (scales & aligns 1:1 with the 3D silhouette at Final phase)
  // Calibrated to match norm coordinates: lion head in reference image spans ~82% of square image height
  const logoPlaneGeo = new THREE.PlaneGeometry(2.38, 2.38);
  geometriesToDispose.push(logoPlaneGeo);
  const logoPlaneMesh = new THREE.Mesh(logoPlaneGeo, materials.finalLogoPlane);
  logoPlaneMesh.position.set(0, -0.015, 0.01);
  logoPlaneMesh.renderOrder = 2;
  root.add(logoPlaneMesh);

  // 7. Breathing Hologram Aura Ring & Orbital Sparks behind the locked UniPro Emblem
  const finalAuraGroup = new THREE.Group();
  finalAuraGroup.position.set(0, -0.015, -0.04);
  finalAuraGroup.visible = false;
  root.add(finalAuraGroup);

  const auraRingGeo = new THREE.RingGeometry(1.12, 1.155, 72);
  geometriesToDispose.push(auraRingGeo);
  const auraRingMat = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  materialsToDispose.push(auraRingMat);
  const auraRingMesh = new THREE.Mesh(auraRingGeo, auraRingMat);
  finalAuraGroup.add(auraRingMesh);

  const auraOuterGeo = new THREE.RingGeometry(1.28, 1.295, 72);
  geometriesToDispose.push(auraOuterGeo);
  const auraOuterMesh = new THREE.Mesh(auraOuterGeo, auraRingMat);
  finalAuraGroup.add(auraOuterMesh);

  const auraSparkGeo = new THREE.SphereGeometry(0.018, 6, 6);
  geometriesToDispose.push(auraSparkGeo);
  const auraSparkMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  materialsToDispose.push(auraSparkMat);
  const auraSparkCount = 18;
  const auraSparks = new THREE.InstancedMesh(auraSparkGeo, auraSparkMat, auraSparkCount);
  auraSparks.frustumCulled = false;
  finalAuraGroup.add(auraSparks);

  function samplePolyline(track: PulseTrack, u: number, out: THREE.Vector3): void {
    const targetDist = u * track.totalLength;
    let acc = 0;
    const pts = track.trace.points;
    for (let s = 0; s < track.segmentLengths.length; s++) {
      const segLen = track.segmentLengths[s];
      if (acc + segLen >= targetDist || s === track.segmentLengths.length - 1) {
        const localT = segLen > 0 ? (targetDist - acc) / segLen : 0;
        const x = pts[s][0] + (pts[s + 1][0] - pts[s][0]) * localT;
        const y = pts[s][1] + (pts[s + 1][1] - pts[s][1]) * localT;
        out.set(x, y, track.trace.zOffset + track.trace.depth * 0.52);
        return;
      }
      acc += segLen;
    }
  }

  function update(
    state: SequenceState,
    bloom: BloomState,
    elapsed: number,
    hoverIntensity = 0,
  ): void {
    const active = state.nodePower > 0.01 || state.traceBuild > 0.01 || state.logoLock > 0.01;
    root.visible = active;
    if (!active) return;

    const depthScale = 0.06 + state.sculptureDepth * 0.94;
    const dis = state.disassembly;
    const logoBlend = state.logoLock;
    const h = Math.max(0, Math.min(1, hoverIntensity));
    const glowMul = bloom.pathwayGlow + h * 0.22;

    // Modulate glowing electronic pathway HDR intensity & additive halo
    materials.emissiveTrace.emissiveIntensity = 1.15 * glowMul;
    materials.pathwayAura.opacity = Math.min(0.45, (0.18 * glowMul + h * 0.04) * (1 - logoBlend));
    materials.nodeRing.emissiveIntensity = 0.85 * glowMul;
    materials.eyeMaterial.emissiveIntensity = 0.65 + 0.45 * glowMul * (1 - logoBlend);

    // Descend gracefully from the lion's upward leap peak into dead-center logo lock
    const leapCarryY = (1 - smoothstep(0.45, 1.0, state.facetLock)) * 0.42;
    const hoverAmp = (1 - logoBlend) * state.facetLock;
    root.position.y = leapCarryY + Math.sin(elapsed * 1.15) * 0.02 * hoverAmp;

    // 1. Update Translucent Crystal Facets
    facetGroup.visible = state.facetLock > 0.02 && logoBlend < 0.98;
    const facetOpacityScale = state.facetLock * (1 - smoothstep(0.65, 0.98, logoBlend));
    for (const fp of facetParts) {
      fp.mesh.position.set(
        fp.disassembleOffset.x * dis,
        fp.disassembleOffset.y * dis,
        fp.baseZ * depthScale + fp.disassembleOffset.z * dis,
      );
      fp.mesh.rotation.set(
        fp.baseTiltX * state.sculptureDepth + fp.disassembleRot.x * dis,
        fp.baseTiltY * state.sculptureDepth + fp.disassembleRot.y * dis,
        fp.disassembleRot.z * dis,
      );
      fp.mesh.scale.set(1, 1, Math.max(0.08, depthScale) * Math.max(0.15, state.facetLock));
    }
    materials.blueCrystal.opacity = (materials.blueCrystal.transmission > 0 ? 0.92 : 0.56) * facetOpacityScale;

    // 2. Update 3D Circuit Traces (build sequentially during Formation, disassemble & flatten at Final)
    for (const tp of traceParts) {
      const window = 0.28;
      const start = tp.spec.formationOrder * (1 - window);
      const buildProgress = smoothstep(start, start + window, state.traceBuild);

      tp.group.visible = buildProgress > 0.01 && logoBlend < 0.99;
      const traceScaleXY = 0.15 + buildProgress * 0.85;
      const traceScaleZ = Math.max(0.06, depthScale * buildProgress);

      tp.group.position.set(
        tp.anchorX + tp.disassembleOffset.x * dis,
        tp.anchorY + tp.disassembleOffset.y * dis,
        tp.spec.zOffset * depthScale + tp.disassembleOffset.z * dis,
      );
      tp.group.rotation.set(
        tp.disassembleRot.x * dis,
        tp.disassembleRot.y * dis,
        tp.disassembleRot.z * dis,
      );
      tp.group.scale.set(traceScaleXY, traceScaleXY, traceScaleZ);

      // Hide rear chassis/glow slightly as we flatten into the exact 2D logo
      tp.chassisMesh.visible = state.sculptureDepth > 0.12;
      tp.glowStrip.visible = state.sculptureDepth > 0.08 || dis > 0.05;
      tp.auraStrip.visible = bloom.enabled && (state.sculptureDepth > 0.12 || dis > 0.05);
    }

    // 3. Update Predator Eyes
    const eyeScale = smoothstep(0.3, 0.72, state.traceBuild);
    eyeGroup.visible = eyeScale > 0.01 && logoBlend < 0.99;
    for (let i = 0; i < eyeMeshes.length; i++) {
      const em = eyeMeshes[i];
      const sign = i === 0 ? 1 : -1;
      em.position.set(sign * 0.12 * dis, 0.18 * dis, 0.24 * depthScale + 0.85 * dis);
      em.scale.set(eyeScale, eyeScale, Math.max(0.08, depthScale));
    }

    // 4. Update 60 Electronic Nodes (illuminate one by one during Opening)
    for (let i = 0; i < nodeParts.length; i++) {
      const np = nodeParts[i];
      const active = computeNodeActivation(np.spec.openingOrder, state.nodePower);
      np.group.visible = active > 0.01 && logoBlend < 0.99;

      const pulse = 0.85 + 0.15 * Math.sin(elapsed * 2.6 + i * 0.55);
      const s = np.spec.radius * (0.25 + 0.75 * active);

      np.group.position.set(
        np.spec.x + np.disassembleOffset.x * dis,
        np.spec.y + np.disassembleOffset.y * dis,
        np.spec.zOffset * depthScale + np.disassembleOffset.z * dis,
      );
      np.group.scale.set(s, s, s * Math.max(0.12, depthScale));

      np.coreMat.emissiveIntensity = (0.45 + active * 1.1 * glowMul * pulse) * (1 - logoBlend * 0.65);
      np.haloMat.opacity = active * (0.22 + 0.14 * glowMul + dis * 0.4) * (1 - logoBlend);
    }

    // 5. Update Animated Electronic Signal Pulses along Pathways
    const pulsesActive = state.traceBuild > 0.55 && logoBlend < 0.94;
    pulseInstanced.visible = pulsesActive;
    if (pulsesActive) {
      let idx = 0;
      const beadScale = (0.75 + 0.45 * dis + (bloom.enabled ? 0.18 : 0)) * (1 - smoothstep(0.75, 0.95, logoBlend));
      for (let t = 0; t < pulseTracks.length; t++) {
        const track = pulseTracks[t];
        for (let b = 0; b < 2; b++) {
          const u = (elapsed * track.speed + track.phaseOffset + b * 0.5) % 1;
          samplePolyline(track, u, _pos);
          const tp = traceParts[t];
          _pos.x += tp.disassembleOffset.x * dis;
          _pos.y += tp.disassembleOffset.y * dis;
          _pos.z = _pos.z * depthScale + tp.disassembleOffset.z * dis;
          _scale.setScalar(beadScale);
          _quat.identity();
          _mat4.compose(_pos, _quat, _scale);
          pulseInstanced.setMatrixAt(idx++, _mat4);
        }
      }
      pulseInstanced.instanceMatrix.needsUpdate = true;
    }

    // 6. Final Exact Logo Crossfade (aligns 1:1 with the flattened sculpture)
    const logoOpacity = smoothstep(0.58, 0.98, logoBlend);
    logoPlaneMesh.visible = logoOpacity > 0.01;
    materials.finalLogoPlane.opacity = logoOpacity;

    // 7. Breathing Hologram Aura behind Locked Logo
    const auraStrength = smoothstep(0.62, 0.98, logoBlend);
    finalAuraGroup.visible = auraStrength > 0.01;
    if (finalAuraGroup.visible) {
      const breath = 1 + Math.sin(elapsed * 1.8) * 0.025;
      auraRingMesh.scale.setScalar(breath);
      auraOuterMesh.scale.setScalar(1 + Math.cos(elapsed * 1.4) * 0.02);
      auraRingMat.opacity = auraStrength * (0.24 + 0.08 * Math.sin(elapsed * 2.1));
      auraSparkMat.opacity = auraStrength * 0.55;
      for (let s = 0; s < auraSparkCount; s++) {
        const a = (s / auraSparkCount) * Math.PI * 2 + elapsed * (s % 2 === 0 ? 0.22 : -0.16);
        const r = 1.14 + (s % 3) * 0.09 + Math.sin(elapsed * 2.2 + s) * 0.025;
        _pos.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        _quat.identity();
        _scale.setScalar(0.65 + 0.35 * Math.sin(elapsed * 3.0 + s * 1.1));
        _mat4.compose(_pos, _quat, _scale);
        auraSparks.setMatrixAt(s, _mat4);
      }
      auraSparks.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    root,
    update,
    dispose: () => {
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
    },
  };
}
