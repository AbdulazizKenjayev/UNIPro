export type Vec2 = readonly [number, number];

export type SequencePhase =
  | 'opening'
  | 'formation'
  | 'hero'
  | 'education'
  | 'technology'
  | 'consulting'
  | 'final';

export type FinishPreset = 'metallic' | 'sapphire' | 'blueprint';

export interface TraceSegmentSpec {
  id: string;
  points: Vec2[];
  zOffset: number;
  width: number;
  depth: number;
  isFaceCore: boolean;
  formationOrder: number; // 0..1 when this trace draws in
}

export interface NodeSpec {
  id: string;
  x: number;
  y: number;
  zOffset: number;
  radius: number;
  openingOrder: number; // 0..1 when this node illuminates during opening
}

export interface FacetSpec {
  id: string;
  polygon: Vec2[];
  zOffset: number;
  depth: number;
  tiltAngleX?: number;
  tiltAngleY?: number;
}

export interface LionMotionState {
  /** 0..1 intensity of the blazing lion eyes (1.0 in the dark opening & through roar) */
  eyeGlow: number;
  /** 0..1 body visibility of the particle lion (0 at dark home screen, 1 as it leaps out) */
  bodyReveal: number;
  /** 0..1 upward jump/leap arc out of darkness */
  pounceArc: number;
  /** 0..1 running/striding intensity */
  strideActive: number;
  /** 0..1 final upward leap before roar & logo morph */
  upwardLeap: number;
  /** 0..1 roar climax intensity (mouth burst & shockwave) */
  roarIntensity: number;
  /** 0..1 expanding acoustic roar wave progress */
  roarWave: number;
  /** 0..1 roar-breath particle stream shooting from roaring jaws */
  roarBreath: number;
  /** 0..1 convergence of roar-breath particles into the UniPro logo */
  roarToLogo: number;
  /** 0..1 lion turning to drifting ash & fading embers after roaring */
  ashDissolve: number;
  /** 0..1 morph blend from particle lion into the UniPro circuit-lion logo */
  circuitMorph: number;
  /** World-space position of the lion */
  posX: number;
  posY: number;
  posZ: number;
  /** Scale multiplier */
  scale: number;
}

export interface SequenceState {
  phase: SequencePhase;
  phaseLabel: string;
  /** 0..1 node illumination progress */
  nodePower: number;
  /** 0..1 circuit pathway construction progress */
  traceBuild: number;
  /** 0..1 translucent electric-blue crystal facets lock-in */
  facetLock: number;
  /** 0..1 3D depth expansion (0 = flat exact logo plane, 1 = full 3D sculpture) */
  sculptureDepth: number;
  /** 0..1 disassembly burst factor (peaks during morph transition) */
  disassembly: number;
  /** 0..1 final exact logo reconstruction blend */
  logoLock: number;
  /** 0..1 final page UI reveal after roar, ash dissolve, and logo lock */
  finalPageReveal: number;
  /** Lion awakening, leap, stride, and logo transformation telemetry */
  lion: LionMotionState;
  /** 0..1 environment blend weights */
  envWeights: {
    studio: number;
    education: number;
    technology: number;
    consulting: number;
    finalLogo: number;
  };
}

// Right-half normalized coordinates (mirrored symmetrically to left half x -> -x)
// Derived directly from the uploaded UniPro circuit-board lion logo.

export const FACE_OUTER_RIGHT: Vec2[] = [
  [0.0, 0.462],
  [0.135, 0.567],
  [0.269, 0.567],
  [0.423, 0.365],
  [0.462, 0.135],
  [0.337, -0.058],
  [0.337, -0.269],
  [0.173, -0.433],
  [0.0, -0.288],
];

export const CHIN_SHIELD_RIGHT: Vec2[] = [
  [0.0, -0.375],
  [0.173, -0.51],
  [0.096, -0.577],
  [0.067, -0.548],
  [0.0, -0.615],
];

export const NOSE_CREST_RIGHT: Vec2[] = [
  [0.0, 0.0],
  [0.115, 0.019],
  [0.269, 0.106],
  [0.135, -0.029],
  [0.034, -0.058],
  [0.034, -0.202],
  [0.163, -0.327],
];

export const EYE_WEDGE_RIGHT: Vec2[] = [
  [0.138, 0.272],
  [0.31, 0.284],
  [0.27, 0.242],
  [0.188, 0.21],
];

interface HalfManeStrand {
  id: string;
  points: Vec2[];
  zOffset: number;
  width: number;
  order: number;
}

const HALF_MANE_STRANDS: HalfManeStrand[] = [
  {
    id: 'm1_crown_outer',
    points: [
      [0.236, 0.947],
      [0.457, 0.947],
      [0.62, 0.793],
    ],
    zOffset: 0.11,
    width: 0.036,
    order: 0.72,
  },
  {
    id: 'm2_crown_inner',
    points: [
      [0.062, 0.764],
      [0.135, 0.832],
      [0.264, 0.832],
    ],
    zOffset: 0.14,
    width: 0.034,
    order: 0.58,
  },
  {
    id: 'm3_upper_jumper',
    points: [
      [0.514, 0.755],
      [0.697, 0.582],
    ],
    zOffset: 0.07,
    width: 0.034,
    order: 0.78,
  },
  {
    id: 'm4_brow_arch_outer',
    points: [
      [0.062, 0.601],
      [0.202, 0.745],
      [0.413, 0.745],
      [0.495, 0.659],
    ],
    zOffset: 0.15,
    width: 0.034,
    order: 0.42,
  },
  {
    id: 'm5_brow_arch_inner',
    points: [
      [0.115, 0.577],
      [0.202, 0.668],
      [0.38, 0.668],
      [0.572, 0.466],
    ],
    zOffset: 0.12,
    width: 0.032,
    order: 0.48,
  },
  {
    id: 'm6_temple_jumper',
    points: [
      [0.591, 0.562],
      [0.726, 0.38],
    ],
    zOffset: 0.06,
    width: 0.034,
    order: 0.82,
  },
  {
    id: 'm7_temple_sweep',
    points: [
      [0.31, 0.56],
      [0.46, 0.41],
      [0.59, 0.28],
      [0.59, 0.195],
      [0.659, 0.149],
    ],
    zOffset: 0.13,
    width: 0.032,
    order: 0.55,
  },
  {
    id: 'm8_side_tip',
    points: [
      [0.764, 0.255],
      [0.851, 0.168],
    ],
    zOffset: 0.04,
    width: 0.036,
    order: 0.9,
  },
  {
    id: 'm9_mid_temple_drop',
    points: [
      [0.462, 0.365],
      [0.548, 0.28],
      [0.548, 0.02],
      [0.582, -0.014],
    ],
    zOffset: 0.14,
    width: 0.031,
    order: 0.52,
  },
  {
    id: 'm10a_cheek_branch',
    points: [
      [0.668, 0.034],
      [0.543, -0.159],
    ],
    zOffset: 0.09,
    width: 0.032,
    order: 0.68,
  },
  {
    id: 'm10b_cheek_vertical',
    points: [
      [0.543, -0.159],
      [0.553, -0.543],
    ],
    zOffset: 0.09,
    width: 0.032,
    order: 0.75,
  },
  {
    id: 'm11_outer_lower_drop',
    points: [
      [0.745, -0.053],
      [0.716, -0.12],
      [0.716, -0.303],
    ],
    zOffset: 0.05,
    width: 0.034,
    order: 0.86,
  },
  {
    id: 'm12_inner_lower_drop',
    points: [
      [0.62, -0.101],
      [0.572, -0.16],
      [0.572, -0.428],
    ],
    zOffset: 0.08,
    width: 0.032,
    order: 0.8,
  },
  {
    id: 'm13_cheek_long_drop',
    points: [
      [0.466, 0.045],
      [0.466, -0.688],
    ],
    zOffset: 0.13,
    width: 0.032,
    order: 0.62,
  },
  {
    id: 'm14_jaw_inner_drop',
    points: [
      [0.37, -0.14],
      [0.37, -0.42],
      [0.293, -0.553],
    ],
    zOffset: 0.15,
    width: 0.031,
    order: 0.64,
  },
  {
    id: 'm15_beard_outer_stem',
    points: [
      [0.245, -0.38],
      [0.245, -0.649],
      [0.351, -0.812],
    ],
    zOffset: 0.14,
    width: 0.033,
    order: 0.74,
  },
  {
    id: 'm16_beard_cross_stem',
    points: [
      [0.045, -0.585],
      [0.216, -0.755],
      [0.216, -0.947],
    ],
    zOffset: 0.12,
    width: 0.034,
    order: 0.84,
  },
  {
    id: 'm17_chin_corner_diag',
    points: [
      [0.188, -0.562],
      [0.072, -0.678],
    ],
    zOffset: 0.16,
    width: 0.032,
    order: 0.66,
  },
  {
    id: 'm18_bottom_dumbbell',
    points: [
      [0.053, -0.764],
      [0.12, -0.88],
    ],
    zOffset: 0.15,
    width: 0.034,
    order: 0.92,
  },
];

interface HalfNodePoint {
  id: string;
  x: number;
  y: number;
  zOffset: number;
  radius: number;
  order: number;
}

const HALF_NODES: HalfNodePoint[] = [
  { id: 'n_crown_inner_start', x: 0.062, y: 0.764, zOffset: 0.15, radius: 0.048, order: 0.12 },
  { id: 'n_crown_inner_end', x: 0.264, y: 0.832, zOffset: 0.15, radius: 0.048, order: 0.24 },
  { id: 'n_crown_outer_start', x: 0.236, y: 0.947, zOffset: 0.12, radius: 0.052, order: 0.18 },
  { id: 'n_crown_outer_end', x: 0.62, y: 0.793, zOffset: 0.12, radius: 0.052, order: 0.56 },
  { id: 'n_upper_jumper_a', x: 0.514, y: 0.755, zOffset: 0.08, radius: 0.049, order: 0.44 },
  { id: 'n_upper_jumper_b', x: 0.697, y: 0.582, zOffset: 0.08, radius: 0.051, order: 0.64 },
  { id: 'n_brow_arch_outer', x: 0.495, y: 0.659, zOffset: 0.16, radius: 0.049, order: 0.36 },
  { id: 'n_brow_arch_inner', x: 0.572, y: 0.466, zOffset: 0.13, radius: 0.048, order: 0.42 },
  { id: 'n_temple_jumper_a', x: 0.591, y: 0.562, zOffset: 0.07, radius: 0.05, order: 0.52 },
  { id: 'n_temple_jumper_b', x: 0.726, y: 0.38, zOffset: 0.07, radius: 0.052, order: 0.7 },
  { id: 'n_temple_sweep_end', x: 0.659, y: 0.149, zOffset: 0.14, radius: 0.05, order: 0.58 },
  { id: 'n_side_tip_a', x: 0.764, y: 0.255, zOffset: 0.05, radius: 0.051, order: 0.78 },
  { id: 'n_side_tip_b', x: 0.851, y: 0.168, zOffset: 0.05, radius: 0.055, order: 0.92 },
  { id: 'n_mid_temple_end', x: 0.582, y: -0.014, zOffset: 0.15, radius: 0.048, order: 0.48 },
  { id: 'n_cheek_branch_a', x: 0.668, y: 0.034, zOffset: 0.1, radius: 0.05, order: 0.6 },
  { id: 'n_cheek_branch_b', x: 0.543, y: -0.159, zOffset: 0.1, radius: 0.05, order: 0.54 },
  { id: 'n_outer_lower_a', x: 0.745, y: -0.053, zOffset: 0.06, radius: 0.052, order: 0.74 },
  { id: 'n_outer_lower_b', x: 0.716, y: -0.303, zOffset: 0.06, radius: 0.053, order: 0.84 },
  { id: 'n_inner_lower_a', x: 0.62, y: -0.101, zOffset: 0.09, radius: 0.049, order: 0.66 },
  { id: 'n_inner_lower_b', x: 0.572, y: -0.428, zOffset: 0.09, radius: 0.052, order: 0.76 },
  { id: 'n_cheek_vertical_mid', x: 0.486, y: -0.312, zOffset: 0.14, radius: 0.047, order: 0.5 },
  { id: 'n_cheek_vertical_end', x: 0.466, y: -0.688, zOffset: 0.14, radius: 0.052, order: 0.8 },
  { id: 'n_cheek_outer_bottom', x: 0.553, y: -0.543, zOffset: 0.1, radius: 0.052, order: 0.82 },
  { id: 'n_jaw_inner_end', x: 0.293, y: -0.553, zOffset: 0.16, radius: 0.05, order: 0.62 },
  { id: 'n_chin_corner', x: 0.188, y: -0.562, zOffset: 0.17, radius: 0.048, order: 0.32 },
  { id: 'n_beard_stem_mid', x: 0.245, y: -0.649, zOffset: 0.15, radius: 0.05, order: 0.72 },
  { id: 'n_beard_outer_tip', x: 0.351, y: -0.812, zOffset: 0.15, radius: 0.052, order: 0.88 },
  { id: 'n_beard_lowest_tip', x: 0.216, y: -0.947, zOffset: 0.13, radius: 0.054, order: 0.96 },
  { id: 'n_bottom_dumbbell_a', x: 0.053, y: -0.764, zOffset: 0.16, radius: 0.05, order: 0.86 },
  { id: 'n_bottom_dumbbell_b', x: 0.12, y: -0.88, zOffset: 0.16, radius: 0.052, order: 0.94 },
];

function mirrorPoints(pts: Vec2[]): Vec2[] {
  return pts.map(([x, y]) => [-x, y] as const);
}

export function buildTraceSpecs(): TraceSegmentSpec[] {
  const traces: TraceSegmentSpec[] = [];

  // Core symmetrical face paths
  traces.push({
    id: 'face_outer_right',
    points: FACE_OUTER_RIGHT,
    zOffset: 0.2,
    width: 0.042,
    depth: 0.09,
    isFaceCore: true,
    formationOrder: 0.05,
  });
  traces.push({
    id: 'face_outer_left',
    points: mirrorPoints(FACE_OUTER_RIGHT),
    zOffset: 0.2,
    width: 0.042,
    depth: 0.09,
    isFaceCore: true,
    formationOrder: 0.05,
  });

  traces.push({
    id: 'chin_shield_right',
    points: CHIN_SHIELD_RIGHT,
    zOffset: 0.22,
    width: 0.038,
    depth: 0.085,
    isFaceCore: true,
    formationOrder: 0.22,
  });
  traces.push({
    id: 'chin_shield_left',
    points: mirrorPoints(CHIN_SHIELD_RIGHT),
    zOffset: 0.22,
    width: 0.038,
    depth: 0.085,
    isFaceCore: true,
    formationOrder: 0.22,
  });

  traces.push({
    id: 'nose_crest_right',
    points: NOSE_CREST_RIGHT,
    zOffset: 0.24,
    width: 0.038,
    depth: 0.095,
    isFaceCore: true,
    formationOrder: 0.14,
  });
  traces.push({
    id: 'nose_crest_left',
    points: mirrorPoints(NOSE_CREST_RIGHT),
    zOffset: 0.24,
    width: 0.038,
    depth: 0.095,
    isFaceCore: true,
    formationOrder: 0.14,
  });

  // Symmetrical circuit mane strands
  for (const strand of HALF_MANE_STRANDS) {
    traces.push({
      id: `${strand.id}_R`,
      points: strand.points,
      zOffset: strand.zOffset,
      width: strand.width,
      depth: 0.075,
      isFaceCore: false,
      formationOrder: strand.order,
    });
    traces.push({
      id: `${strand.id}_L`,
      points: mirrorPoints(strand.points),
      zOffset: strand.zOffset,
      width: strand.width,
      depth: 0.075,
      isFaceCore: false,
      formationOrder: strand.order,
    });
  }

  return traces;
}

export function buildNodeSpecs(): NodeSpec[] {
  const nodes: NodeSpec[] = [];
  for (const n of HALF_NODES) {
    nodes.push({
      id: `${n.id}_R`,
      x: n.x,
      y: n.y,
      zOffset: n.zOffset,
      radius: n.radius,
      openingOrder: n.order,
    });
    nodes.push({
      id: `${n.id}_L`,
      x: -n.x,
      y: n.y,
      zOffset: n.zOffset,
      radius: n.radius,
      openingOrder: n.order,
    });
  }
  return nodes;
}

export function buildArmorFacets(): FacetSpec[] {
  // Translucent electric-blue crystalline armor plates sitting beneath the white metallic traces
  const facets: FacetSpec[] = [
    {
      id: 'forehead_crown_plate',
      polygon: [
        [0.0, 0.455],
        [0.13, 0.56],
        [0.26, 0.56],
        [0.39, 0.37],
        [0.29, 0.29],
        [0.0, 0.14],
        [-0.29, 0.29],
        [-0.39, 0.37],
        [-0.26, 0.56],
        [-0.13, 0.56],
      ],
      zOffset: 0.04,
      depth: 0.1,
      tiltAngleX: -0.05,
    },
    {
      id: 'cheek_plate_R',
      polygon: [
        [0.29, 0.29],
        [0.415, 0.36],
        [0.452, 0.135],
        [0.33, -0.055],
        [0.33, -0.26],
        [0.175, -0.415],
        [0.04, -0.21],
        [0.04, -0.05],
        [0.25, 0.1],
      ],
      zOffset: 0.02,
      depth: 0.095,
      tiltAngleY: 0.14,
    },
    {
      id: 'cheek_plate_L',
      polygon: mirrorPoints([
        [0.29, 0.29],
        [0.415, 0.36],
        [0.452, 0.135],
        [0.33, -0.055],
        [0.33, -0.26],
        [0.175, -0.415],
        [0.04, -0.21],
        [0.04, -0.05],
        [0.25, 0.1],
      ]).reverse(),
      zOffset: 0.02,
      depth: 0.095,
      tiltAngleY: -0.14,
    },
    {
      id: 'nose_bridge_prism',
      polygon: [
        [0.0, 0.23],
        [0.14, 0.24],
        [0.25, 0.105],
        [0.125, -0.025],
        [0.03, -0.055],
        [0.03, -0.2],
        [0.0, -0.27],
        [-0.03, -0.2],
        [-0.03, -0.055],
        [-0.125, -0.025],
        [-0.25, 0.105],
        [-0.14, 0.24],
      ],
      zOffset: 0.09,
      depth: 0.11,
      tiltAngleX: 0.04,
    },
    {
      id: 'chin_crystal',
      polygon: [
        [0.0, -0.375],
        [0.165, -0.505],
        [0.09, -0.568],
        [0.064, -0.542],
        [0.0, -0.605],
        [-0.064, -0.542],
        [-0.09, -0.568],
        [-0.165, -0.505],
      ],
      zOffset: 0.07,
      depth: 0.09,
      tiltAngleX: 0.08,
    },
    {
      id: 'mane_backing_crest_R',
      polygon: [
        [0.2, 0.74],
        [0.45, 0.74],
        [0.68, 0.56],
        [0.78, 0.17],
        [0.68, -0.32],
        [0.46, -0.66],
        [0.22, -0.82],
        [0.18, -0.52],
        [0.34, -0.27],
        [0.46, 0.135],
        [0.42, 0.37],
        [0.27, 0.57],
      ],
      zOffset: -0.06,
      depth: 0.06,
      tiltAngleY: 0.1,
    },
    {
      id: 'mane_backing_crest_L',
      polygon: mirrorPoints([
        [0.2, 0.74],
        [0.45, 0.74],
        [0.68, 0.56],
        [0.78, 0.17],
        [0.68, -0.32],
        [0.46, -0.66],
        [0.22, -0.82],
        [0.18, -0.52],
        [0.34, -0.27],
        [0.46, 0.135],
        [0.42, 0.37],
        [0.27, 0.57],
      ]).reverse(),
      zOffset: -0.06,
      depth: 0.06,
      tiltAngleY: -0.1,
    },
  ];
  return facets;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export interface QuadrupedPose {
  /** Whole-body pitch in radians (+ tilts nose up for upward leap, - pitches forward on landing) */
  bodyPitch: number;
  /** Subtle lateral shoulder/pelvis weight transfer roll */
  bodyRoll: number;
  /** Spine ribcage pitch flexion */
  chestPitch: number;
  /** Spine pelvis/lumbar pitch flexion */
  pelvisPitch: number;
  /** Vertical gallop bounce offset */
  bounceY: number;
  /** Neck & head pitch/yaw stabilization + jaw roar opening */
  neckPitch: number;
  headPitch: number;
  headYaw: number;
  jawOpen: number;
  /** Front-Left limb joints (negative X rot = forward swing toward +Z) */
  flShoulder: number;
  flElbow: number;
  flWrist: number;
  /** Front-Right limb joints */
  frShoulder: number;
  frElbow: number;
  frWrist: number;
  /** Back-Left limb joints */
  blHip: number;
  blKnee: number;
  blAnkle: number;
  /** Back-Right limb joints */
  brHip: number;
  brKnee: number;
  brAnkle: number;
  /** Tail wave pitch & lateral sway */
  tailBasePitch: number;
  tailMidPitch: number;
  tailTipPitch: number;
  tailSwayY: number;
}

/**
 * Pure deterministic feline quadruped kinematics mapping SequenceState + stridePhase
 * into natural standing, crouching, leaping, weighted 4-beat feline stride, and skyward roar leap.
 * Coordinate convention: lion faces +Z, +Y up; rotation.x < 0 swings downward limbs forward (+Z).
 */
export function computeQuadrupedGait(state: SequenceState, stridePhase: number): QuadrupedPose {
  const l = state.lion;
  const runW = clamp01(l.strideActive);
  const pounceW = clamp01(l.pounceArc);
  const leapW = clamp01(l.upwardLeap);
  const idleW = clamp01(1 - Math.max(runW, pounceW, leapW));

  // Authentic 4-beat feline rotary/prowl sequence: FL -> BR -> FR -> BL
  const flPhase = stridePhase;
  const brPhase = stridePhase - 1.55;
  const frPhase = stridePhase - 3.05;
  const blPhase = stridePhase - 4.65;

  // Asymmetric feline swing (fast folded recovery forward) vs stance (planted push-off sweep back)
  const frontJoint = (ph: number) => {
    const s = Math.sin(ph);
    const lift = Math.pow(Math.max(0, Math.cos(ph)), 1.35); // positive during swing-forward recovery
    const stance = Math.max(0, -Math.cos(ph));
    const shoulder = -0.04 + s * 0.56;
    const elbow = -0.14 - lift * 0.88 + stance * 0.08; // tucks paw up cleanly in swing, extends straight on plant
    const wrist = 0.16 + lift * 0.54 - stance * 0.12;
    return { shoulder, elbow, wrist };
  };

  const backJoint = (ph: number) => {
    const s = Math.sin(ph);
    const lift = Math.pow(Math.max(0, Math.cos(ph)), 1.35);
    const stance = Math.max(0, -Math.cos(ph));
    const hip = -0.18 + s * 0.54;
    const knee = 0.54 + lift * 0.42 - stance * 0.22;
    const ankle = -0.32 - lift * 0.28 + stance * 0.14;
    return { hip, knee, ankle };
  };

  const fl = frontJoint(flPhase);
  const fr = frontJoint(frPhase);
  const bl = backJoint(blPhase);
  const br = backJoint(brPhase);

  // Idle stalking stance
  const idleFrontShoulder = 0.06;
  const idleFrontElbow = -0.18;
  const idleFrontWrist = 0.14;
  const idleBackHip = -0.24;
  const idleBackKnee = 0.56;
  const idleBackAnkle = -0.32;

  // Swift initial pounce out of darkness
  const pounceFrontShoulder = -0.78;
  const pounceFrontElbow = -0.32;
  const pounceFrontWrist = 0.62;
  const pounceBackHip = 0.48;
  const pounceBackKnee = 0.34;
  const pounceBackAnkle = -0.18;

  // Upward final skyward leap before roar
  const leapFrontShoulder = -1.04;
  const leapFrontElbow = -0.24;
  const leapFrontWrist = 0.52;
  const leapBackHip = 0.68;
  const leapBackKnee = 0.24;
  const leapBackAnkle = -0.15;

  const blendPose = (idleVal: number, runVal: number, pounceVal: number, leapVal: number): number => {
    const base = idleVal * idleW + runVal * runW;
    const norm = idleW + runW > 0.001 ? base / Math.max(1, idleW + runW) : idleVal;
    const withPounce = norm * (1 - pounceW * 0.85) + pounceVal * (pounceW * 0.85);
    return withPounce * (1 - leapW) + leapVal * leapW;
  };

  // Spine flexion, subtle lateral weight roll & grounded suspension
  const spineWave = Math.sin(stridePhase * 2.0 - 0.4);
  const chestPitch = spineWave * 0.065 * runW - pounceW * 0.12 - leapW * 0.16;
  const pelvisPitch = -spineWave * 0.08 * runW + pounceW * 0.15 + leapW * 0.20;

  const bodyPitch =
    spineWave * 0.045 * runW -
    pounceW * 0.14 +
    leapW * -0.50;

  const bodyRoll = Math.sin(stridePhase) * 0.045 * runW;
  const bounceY = (0.5 - 0.5 * Math.cos(stridePhase * 2.0)) * 0.036 * runW;

  // Real big-cat head stabilization: neck & head counter-pitch so gaze stays locked forward!
  const neckPitch = -bodyPitch * 0.58 + 0.08 * runW + leapW * 0.12;
  const headPitch = -bodyPitch * 0.35 - chestPitch * 0.65 + pounceW * 0.10;
  const headYaw = Math.sin(stridePhase) * 0.025 * runW;
  const jawOpen = clamp01(pounceW * 0.35 + leapW * 0.72 + l.roarIntensity * 0.95);

  return {
    bodyPitch,
    bodyRoll,
    chestPitch,
    pelvisPitch,
    bounceY,
    neckPitch,
    headPitch,
    headYaw,
    jawOpen,
    flShoulder: blendPose(idleFrontShoulder, fl.shoulder, pounceFrontShoulder, leapFrontShoulder),
    flElbow: blendPose(idleFrontElbow, fl.elbow, pounceFrontElbow, leapFrontElbow),
    flWrist: blendPose(idleFrontWrist, fl.wrist, pounceFrontWrist, leapFrontWrist),
    frShoulder: blendPose(idleFrontShoulder, fr.shoulder, pounceFrontShoulder - 0.10, leapFrontShoulder - 0.08),
    frElbow: blendPose(idleFrontElbow, fr.elbow, pounceFrontElbow, leapFrontElbow),
    frWrist: blendPose(idleFrontWrist, fr.wrist, pounceFrontWrist, leapFrontWrist),
    blHip: blendPose(idleBackHip, bl.hip, pounceBackHip, leapBackHip),
    blKnee: blendPose(idleBackKnee, bl.knee, pounceBackKnee, leapBackKnee),
    blAnkle: blendPose(idleBackAnkle, bl.ankle, pounceBackAnkle, leapBackAnkle),
    brHip: blendPose(idleBackHip, br.hip, pounceBackHip + 0.08, leapBackHip + 0.06),
    brKnee: blendPose(idleBackKnee, br.knee, pounceBackKnee, leapBackKnee),
    brAnkle: blendPose(idleBackAnkle, br.ankle, pounceBackAnkle, leapBackAnkle),
    tailBasePitch: 0.22 + spineWave * 0.16 * runW + pounceW * 0.28 + leapW * 0.42,
    tailMidPitch: 0.30 - spineWave * 0.20 * runW + pounceW * 0.20,
    tailTipPitch: 0.24 + Math.cos(stridePhase) * 0.26 * runW,
    tailSwayY: Math.sin(stridePhase + 0.8) * 0.22 * (0.3 + 0.7 * runW),
  };
}

/**
 * Pure state machine mapping intro timeline (0..1) + scroll progress (0..1)
 * to deterministic sculpture animation parameters and business environments.
 * Strict Finale Sequencing:
 *   1) Roar blasts breath particles first (zero logo visible until roar!)
 *   2) Roar particles condense into UniPro circuit logo while lion dissolves into ash
 *   3) Only after ash dissolve + logo formation does Final Page UI reveal cleanly.
 */
export function computeSequenceState(introProgress: number, scrollProgress: number): SequenceState {
  const intro = clamp01(introProgress);
  const scroll = clamp01(scrollProgress);

  const effectiveIntro = scroll > 0.03 ? 1 : intro;

  // Phase selection matching scroll progression
  let phase: SequencePhase = 'hero';
  let phaseLabel = 'Awakened in Shadow';

  if (scroll <= 0.04 && intro < 0.6) {
    phase = 'opening';
    phaseLabel = 'Systems Awakening';
  } else if (scroll < 0.16) {
    phase = 'hero';
    phaseLabel = 'Awakened in Shadow';
  } else if (scroll < 0.42) {
    phase = 'education';
    phaseLabel = 'Enterprise Systems & AI';
  } else if (scroll < 0.65) {
    phase = 'technology';
    phaseLabel = 'Commerce & Digital Growth';
  } else if (scroll < 0.785) {
    phase = 'consulting';
    phaseLabel = 'Partnerships & IT Team';
  } else {
    phase = 'final';
    phaseLabel = 'UniPro IT Group';
  }

  // Stage 1: Only eyes blaze brightly in the dark at scroll = 0
  const eyeIgnition = smoothstep(0.0, 0.55, effectiveIntro);
  const eyeFadeOut = 1 - smoothstep(0.87, 0.935, scroll);
  const eyeGlow = eyeIgnition * eyeFadeOut;

  // Stage 2: Scroll down -> Lion leaps swiftly out of darkness and lands cleanly onto stride
  const pounceT = smoothstep(0.05, 0.22, scroll);
  const pounceArc = Math.sin(pounceT * Math.PI);
  const leapReveal = smoothstep(0.05, 0.18, scroll);

  // Stage 3: Weighted big-cat stride forward across Education, Technology, and Consulting
  const walkT = smoothstep(0.20, 0.72, scroll);
  const strideActive = smoothstep(0.16, 0.26, scroll) * (1 - smoothstep(0.70, 0.77, scroll));

  // Stage 4: Crouch -> Skyward Leap -> Roar Breath -> Logo Emerges from Roar while Lion Turns to Ash
  const crouchDip = smoothstep(0.70, 0.75, scroll) * (1 - smoothstep(0.75, 0.79, scroll));
  const upwardLeap = smoothstep(0.75, 0.85, scroll);

  const roarRise = smoothstep(0.77, 0.815, scroll);
  const roarFall = 1 - smoothstep(0.855, 0.91, scroll);
  const roarIntensity = roarRise * roarFall;
  const roarWave = smoothstep(0.78, 0.94, scroll);

  // Particles shoot from roaring mouth first; only AFTER roar climax do they crystallize into UniPro logo
  const roarBreath = smoothstep(0.775, 0.845, scroll) * (1 - smoothstep(0.925, 0.97, scroll));
  const roarToLogo = smoothstep(0.835, 0.935, scroll);
  const ashDissolve = smoothstep(0.84, 0.935, scroll);

  const circuitMorph = roarToLogo;
  const morphFadeOut = 1 - smoothstep(0.915, 0.955, scroll);
  const bodyReveal = leapReveal * morphFadeOut;

  const basePosY =
    -0.08 +
    pounceT * 0.02 +
    pounceArc * 0.34 -
    crouchDip * 0.16 +
    upwardLeap * 0.58;
  const posX = 0;
  const posY = basePosY * (1 - circuitMorph * 0.85);
  const basePosZ = -1.55 + pounceT * 1.05 + walkT * 0.82 - upwardLeap * 0.42;
  const posZ = basePosZ * (1 - circuitMorph * 0.85);
  const scale = (0.94 + pounceT * 0.04 + walkT * 0.04 + upwardLeap * 0.08) * (1 - circuitMorph) + circuitMorph;

  // ZERO UniPro logo geometry appears until roar reaches peak & roar particles stream outward (>= 0.835)
  const nodePower = smoothstep(0.835, 0.925, scroll);
  const traceBuild = smoothstep(0.845, 0.94, scroll);
  const facetLock = smoothstep(0.875, 0.955, scroll);

  const disassembleRise = smoothstep(0.835, 0.885, scroll);
  const disassembleSettle = 1 - smoothstep(0.885, 0.965, scroll);
  const disassembly = disassembleRise * disassembleSettle;

  const logoLock = smoothstep(0.935, 0.99, scroll);
  const sculptureDepth = facetLock * (1 - smoothstep(0.925, 0.98, scroll));
  const finalPageReveal = smoothstep(0.925, 0.985, scroll);

  // Environment transition weights
  const educationW = smoothstep(0.14, 0.24, scroll) * (1 - smoothstep(0.39, 0.47, scroll));
  const technologyW = smoothstep(0.40, 0.49, scroll) * (1 - smoothstep(0.62, 0.70, scroll));
  const consultingW = smoothstep(0.62, 0.69, scroll) * (1 - smoothstep(0.74, 0.785, scroll));
  const finalLogoW = smoothstep(0.86, 0.96, scroll);
  const studioW = Math.max(0, 1 - Math.min(1, educationW + technologyW + consultingW + finalLogoW));

  return {
    phase,
    phaseLabel,
    nodePower,
    traceBuild,
    facetLock,
    sculptureDepth,
    disassembly,
    logoLock,
    finalPageReveal,
    lion: {
      eyeGlow,
      bodyReveal,
      pounceArc,
      strideActive,
      upwardLeap,
      roarIntensity,
      roarWave,
      roarBreath,
      roarToLogo,
      ashDissolve,
      circuitMorph,
      posX,
      posY,
      posZ,
      scale,
    },
    envWeights: {
      studio: studioW,
      education: educationW,
      technology: technologyW,
      consulting: consultingW,
      finalLogo: finalLogoW,
    },
  };
}

export interface LogoSamplePoint {
  x: number;
  y: number;
  z: number;
  angle: number;
  gradT: number;
}

/**
 * Deterministically samples points along the official UniPro circuit-lion traces,
 * 60 circular nodes, and eye wedges so roaring lion particles condense directly into the emblem.
 */
export function sampleUniProLogoPoints(targetCount: number): LogoSamplePoint[] {
  const candidates: LogoSamplePoint[] = [];
  const traces = buildTraceSpecs();
  const nodes = buildNodeSpecs();

  // 1. Sample along all circuit trace polylines
  for (const t of traces) {
    for (let s = 0; s < t.points.length - 1; s++) {
      const [x0, y0] = t.points[s];
      const [x1, y1] = t.points[s + 1];
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(4, Math.ceil(segLen * 32));
      for (let k = 0; k <= steps; k++) {
        const u = k / steps;
        const x = x0 + (x1 - x0) * u;
        const y = y0 + (y1 - y0) * u;
        const gradT = clamp01((y + 0.95) / 1.9);
        candidates.push({
          x,
          y,
          z: t.zOffset * 0.25,
          angle: Math.atan2(y, x),
          gradT,
        });
      }
    }
  }

  // 2. Sample rings & centers around all 60 electronic nodes
  for (const n of nodes) {
    const gradT = clamp01((n.y + 0.95) / 1.9);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const r = k === 0 ? 0 : n.radius * 0.85;
      const x = n.x + Math.cos(a) * r;
      const y = n.y + Math.sin(a) * r;
      candidates.push({
        x,
        y,
        z: n.zOffset * 0.25,
        angle: Math.atan2(y, x),
        gradT,
      });
    }
  }

  // 3. Sample both geometric predator eyes
  for (const sign of [1, -1]) {
    for (let i = 0; i < EYE_WEDGE_RIGHT.length; i++) {
      const [ex0, ey0] = EYE_WEDGE_RIGHT[i];
      const [ex1, ey1] = EYE_WEDGE_RIGHT[(i + 1) % EYE_WEDGE_RIGHT.length];
      for (let k = 0; k < 5; k++) {
        const u = k / 4;
        const x = sign * (ex0 + (ex1 - ex0) * u);
        const y = ey0 + (ey1 - ey0) * u;
        candidates.push({
          x,
          y,
          z: 0.08,
          angle: Math.atan2(y, x),
          gradT: clamp01((y + 0.95) / 1.9),
        });
      }
    }
  }

  // Sort by polar angle for clean helical swirl mapping
  candidates.sort((a, b) => a.angle - b.angle);

  const out: LogoSamplePoint[] = [];
  for (let i = 0; i < targetCount; i++) {
    const idx = Math.floor((i / targetCount) * candidates.length) % candidates.length;
    out.push(candidates[idx]);
  }
  return out;
}

export function computeNodeActivation(nodeOrder: number, nodePower: number): number {
  const window = 0.22;
  const start = nodeOrder * (1 - window);
  return smoothstep(start, start + window, nodePower);
}

export interface BloomState {
  enabled: boolean;
  /** UnrealBloomPass strength (0..1.8) */
  strength: number;
  /** UnrealBloomPass radius (0..1) */
  radius: number;
  /** UnrealBloomPass luminance threshold */
  threshold: number;
  /** Pathway & eye emissive multiplier */
  pathwayGlow: number;
}

/**
 * Pure bloom intensity curve: illuminates the blazing eyes in the dark hero screen,
 * surges dramatically during the upward leap + roar shockwave + circuit particle morph,
 * and tapers cleanly on final logo lock.
 */
export function computeBloomState(
  seq: SequenceState,
  elapsed: number,
  enabled: boolean,
): BloomState {
  if (!enabled) {
    return {
      enabled: false,
      strength: 0,
      radius: 0.35,
      threshold: 1.0,
      pathwayGlow: 0.45,
    };
  }

  const eyeEnergy = seq.lion.eyeGlow * (1 - seq.lion.circuitMorph) * 0.88;
  const roarSurge = seq.lion.roarIntensity * 0.72;
  const circuitEnergy = seq.traceBuild * 0.95 + seq.disassembly * 0.65;

  const baseStrength = 0.26 + eyeEnergy * 0.72 + roarSurge + circuitEnergy * 0.65;
  const harmonicPulse = 1 + Math.sin(elapsed * 2.1) * 0.08 * (1 - seq.logoLock);
  const logoTaper = 1 - smoothstep(0.62, 0.98, seq.logoLock);

  const strength = Math.max(0, Math.min(1.6, baseStrength * harmonicPulse * logoTaper));
  const radius = 0.48 + seq.disassembly * 0.22 + seq.lion.roarIntensity * 0.16;
  const threshold = 0.90;
  const pathwayGlow =
    (0.72 + seq.traceBuild * 1.15 + seq.disassembly * 0.75 + eyeEnergy * 0.4 + roarSurge * 0.65) *
    (0.35 + 0.65 * logoTaper);

  return {
    enabled: true,
    strength,
    radius,
    threshold,
    pathwayGlow,
  };
}

export interface NodeScatterInput {
  scrollSpeed: number;
  phasePulse: number;
  pounceArc: number;
  upwardLeap: number;
  ashDissolve: number;
  logoLock: number;
  isPaused: boolean;
}

/**
 * Computes temporary wireframe node scatter/reform intensity during phase transitions
 * and scroll movement, tapering cleanly to 0 when resting, paused, or dissolved.
 */
export function computeNodeScatterIntensity(input: NodeScatterInput): number {
  if (input.isPaused || input.ashDissolve > 0.85 || input.logoLock > 0.92) {
    return 0;
  }
  const logoFade = 1 - smoothstep(0.68, 0.92, input.logoLock);
  const ashFade = 1 - smoothstep(0.45, 0.85, input.ashDissolve);
  const scrollSignal = Math.min(1, Math.max(0, input.scrollSpeed * 1.15));
  const transitionSignal = Math.min(1, Math.max(0, input.phasePulse));
  const leapSignal = Math.min(1, Math.max(0, input.pounceArc * 0.45 + input.upwardLeap * 0.55));
  return Math.min(1, Math.max(transitionSignal, scrollSignal * 0.85 + leapSignal * 0.35)) * logoFade * ashFade;
}

export function computeIntroLaserPulse(introProgress: number, scrollProgress: number): number {
  if (scrollProgress > 0.03 || introProgress >= 0.99) return 0;
  const rise = smoothstep(0.24, 0.52, introProgress);
  const fall = 1 - smoothstep(0.76, 0.99, introProgress);
  return rise * fall;
}

export function computeShockwaveEnvelope(progress: number): number {
  if (progress <= 0 || progress >= 1) return 0;
  return Math.sin(clamp01(progress) * Math.PI) * (1 - progress * 0.35);
}

export interface RoarCinematicFx {
  chromaticAmount: number;
  shakeAmp: number;
}

export function computeRoarCinematicFx(
  roarIntensity: number,
  shockwaveEnvelope: number,
  isPaused: boolean,
): RoarCinematicFx {
  if (isPaused) {
    return { chromaticAmount: 0, shakeAmp: 0 };
  }
  const roar = clamp01(roarIntensity);
  const shock = clamp01(shockwaveEnvelope);
  const chromaticAmount = Math.min(1, roar * 0.85 + shock * 0.65);
  const shakeAmp = roar * 0.032 + shock * 0.016;
  return { chromaticAmount, shakeAmp };
}

export const SECTION_TARGETS: ReadonlyArray<{
  id: SequencePhase;
  label: string;
  scrollRatio: number;
}> = [
  { id: 'hero', label: 'Hero', scrollRatio: 0.0 },
  { id: 'education', label: 'Systems & AI', scrollRatio: 0.28 },
  { id: 'technology', label: 'Web & Growth', scrollRatio: 0.52 },
  { id: 'consulting', label: 'Partners & Team', scrollRatio: 0.70 },
  { id: 'final', label: 'IT Overview', scrollRatio: 1.0 },
];

export interface PhaseAccentTheme {
  token: 'amber' | 'sky' | 'emerald';
  strokeHex: string;
}

export function getPhaseAccentTheme(phase: SequencePhase): PhaseAccentTheme {
  if (phase === 'education') {
    return { token: 'amber', strokeHex: '#fbbf24' };
  }
  if (phase === 'consulting') {
    return { token: 'emerald', strokeHex: '#34d399' };
  }
  return { token: 'sky', strokeHex: '#38bdf8' };
}

/**
 * Deterministic eased count-up value formatter used by metric cards.
 */
export function computeCountUpValue(
  target: number,
  progress: number,
  decimals = 0,
): string {
  const t = clamp01(progress);
  const eased = 1 - Math.pow(1 - t, 3);
  const val = target * eased;
  return val.toFixed(decimals);
}
