import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActiveSectionJsonLd,
  FAQ_ITEMS,
  getActiveSectionSeoMeta,
} from '../seo/structuredData';
import { computeMotionBlurParams } from './motionBlurPass';
import { computeAmbientAudioParams, getSequenceChirpProfile } from './roarAudio';
import {
  buildArmorFacets,
  buildNodeSpecs,
  buildTraceSpecs,
  computeBloomState,
  computeCountUpValue,
  computeIntroLaserPulse,
  computeNodeActivation,
  computeNodeScatterIntensity,
  computeQuadrupedGait,
  computeRoarCinematicFx,
  computeSequenceState,
  computeShockwaveEnvelope,
  getPhaseAccentTheme,
  sampleUniProLogoPoints,
} from './uniproBlueprint';

test('blueprint preserves exact bilateral symmetry for all traces and nodes', () => {
  const traces = buildTraceSpecs();
  const nodes = buildNodeSpecs();

  assert.equal(traces.length % 2, 0);
  assert.equal(nodes.length % 2, 0);
  assert.ok(nodes.length >= 50, `Expected at least 50 symmetrical nodes, got ${nodes.length}`);

  for (let i = 0; i < nodes.length; i += 2) {
    const right = nodes[i];
    const left = nodes[i + 1];
    assert.equal(right.x, -left.x);
    assert.equal(right.y, left.y);
    assert.equal(right.zOffset, left.zOffset);
    assert.equal(right.radius, left.radius);
  }

  for (let i = 0; i < traces.length; i += 2) {
    const right = traces[i];
    const left = traces[i + 1];
    assert.equal(right.points.length, left.points.length);
    for (let p = 0; p < right.points.length; p++) {
      assert.equal(right.points[p][0], -left.points[p][0]);
      assert.equal(right.points[p][1], left.points[p][1]);
    }
  }
});

test('all blueprint geometry stays within normalized [-1, 1] bounding square', () => {
  const traces = buildTraceSpecs();
  const nodes = buildNodeSpecs();
  const facets = buildArmorFacets();

  for (const n of nodes) {
    assert.ok(Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1, `Node ${n.id} out of bounds`);
  }
  for (const t of traces) {
    for (const [x, y] of t.points) {
      assert.ok(Math.abs(x) <= 1 && Math.abs(y) <= 1, `Trace ${t.id} out of bounds`);
    }
  }
  for (const f of facets) {
    assert.ok(f.polygon.length >= 3, `Facet ${f.id} must have at least 3 vertices`);
  }
});

test('sequence state machine progresses from dark glowing eyes -> leap -> walk -> upward leap -> final logo', () => {
  const opening = computeSequenceState(0.15, 0.0);
  assert.equal(opening.phase, 'opening');
  assert.ok(opening.lion.eyeGlow > 0 && opening.lion.bodyReveal === 0);

  const heroDark = computeSequenceState(1.0, 0.0);
  assert.equal(heroDark.phase, 'hero');
  assert.equal(heroDark.lion.eyeGlow, 1);
  assert.equal(heroDark.lion.bodyReveal, 0, 'Only eyes should glow on the home screen before scrolling');
  assert.equal(heroDark.logoLock, 0);

  const pounceEdu = computeSequenceState(1.0, 0.22);
  assert.equal(pounceEdu.phase, 'education');
  assert.equal(pounceEdu.lion.bodyReveal, 1);
  assert.ok(pounceEdu.lion.strideActive > 0.5, 'Lion should settle onto feline stride smoothly');
  assert.ok(pounceEdu.envWeights.education > 0.7);
  assert.equal(pounceEdu.traceBuild, 0, 'No logo geometry appears before the roar');

  const strideTech = computeSequenceState(1.0, 0.52);
  assert.equal(strideTech.phase, 'technology');
  assert.ok(strideTech.lion.strideActive > 0.8, 'Lion should stride forward during mid scroll');
  assert.ok(strideTech.lion.posZ > pounceEdu.lion.posZ, 'Lion advances forward toward viewer');
  assert.ok(strideTech.envWeights.technology > 0.7);
  assert.equal(strideTech.nodePower, 0, 'No logo nodes illuminate before roar');

  const consulting = computeSequenceState(1.0, 0.70);
  assert.equal(consulting.phase, 'consulting');
  assert.ok(consulting.envWeights.consulting > 0.7);

  // At roar peak (0.815), jaws roar and emit particles BEFORE any logo geometry forms
  const roarPeak = computeSequenceState(1.0, 0.815);
  assert.ok(roarPeak.lion.upwardLeap > 0.5, 'Lion leaps upward to roar');
  assert.ok(roarPeak.lion.roarIntensity > 0.75, 'Lion roars at climax before logo crystallizes');
  assert.ok(roarPeak.lion.roarBreath > 0.45, 'Roar breath particle stream launches from jaws');
  assert.equal(roarPeak.traceBuild, 0, 'Zero logo circuit geometry before roar completes');
  assert.equal(roarPeak.nodePower, 0, 'Zero logo nodes before roar completes');
  assert.equal(roarPeak.finalPageReveal, 0, 'Final page stays hidden during roar');

  // Post-roar (0.89): roar particles condense into UniPro logo as lion turns to drifting ash
  const ashMorph = computeSequenceState(1.0, 0.89);
  assert.ok(ashMorph.lion.roarToLogo > 0.45, 'Roar particles converge onto UniPro emblem');
  assert.ok(ashMorph.lion.ashDissolve > 0.4, 'Lion dissolves into drifting ash after roaring');
  assert.ok(ashMorph.traceBuild > 0.25, 'Circuit traces materialize from roar particles');
  assert.equal(ashMorph.finalPageReveal, 0, 'Final page waits for ash dissolve & logo lock');

  const finalLogo = computeSequenceState(1.0, 1.0);
  assert.equal(finalLogo.phase, 'final');
  assert.equal(finalLogo.logoLock, 1);
  assert.equal(finalLogo.lion.ashDissolve, 1);
  assert.equal(finalLogo.finalPageReveal, 1);
  assert.equal(finalLogo.lion.bodyReveal, 0);
  assert.equal(finalLogo.sculptureDepth, 0);
  assert.equal(finalLogo.disassembly, 0);
});

test('quadruped gait articulates running legs, spine bounce, lateral weight roll, and upward leap pitch', () => {
  const runState = computeSequenceState(1.0, 0.52);
  const poseA = computeQuadrupedGait(runState, 0.5);
  const poseB = computeQuadrupedGait(runState, 0.5 + Math.PI);
  const poseC = computeQuadrupedGait(runState, 1.3);

  assert.notEqual(poseA.flShoulder, poseB.flShoulder, 'Front legs must swing smoothly across stride phases');
  assert.notEqual(poseA.blHip, poseB.blHip, 'Hind legs must swing smoothly across stride phases');
  assert.ok(Math.abs(poseA.flShoulder - poseA.frShoulder) > 0.4, 'Left and right front legs alternate naturally');
  assert.ok(Math.abs(poseC.flShoulder - poseC.blHip) > 0.25, 'Front and back limbs use realistic 4-beat phase offset');
  assert.notEqual(poseA.bodyRoll, 0, 'Walking big cat transfers subtle lateral weight across stride');

  const leapState = computeSequenceState(1.0, 0.84);
  const leapPose = computeQuadrupedGait(leapState, 0);
  assert.ok(leapPose.bodyPitch < -0.3, 'Upward leap pitches chest/head skyward');
  assert.ok(leapPose.flShoulder < -0.7, 'Front legs reach forward/upward during skyward leap');
  assert.ok(leapPose.blHip > 0.4, 'Hind legs extend backward on leap push-off');
});

test('individual nodes illuminate sequentially during opening', () => {
  const earlyNode = computeNodeActivation(0.05, 0.25);
  const lateNode = computeNodeActivation(0.95, 0.25);
  assert.ok(earlyNode > lateNode);
  assert.equal(computeNodeActivation(0.95, 1.0), 1);
  assert.equal(computeNodeActivation(0.05, 0.0), 0);
});

test('bloom state illuminates eyes in hero, surges at morph, and tapers off on final logo lock or when disabled', () => {
  const heroSeq = computeSequenceState(1.0, 0.0);
  const morphSeq = computeSequenceState(1.0, 0.89);
  const finalSeq = computeSequenceState(1.0, 1.0);

  const heroBloom = computeBloomState(heroSeq, 1.0, true);
  assert.ok(heroBloom.strength > 0.7, `Expected visible hero eye bloom, got ${heroBloom.strength}`);

  const morphBloom = computeBloomState(morphSeq, 1.0, true);
  assert.ok(morphBloom.strength > heroBloom.strength, 'Expected bloom surge during circuit logo morph');
  assert.ok(morphBloom.pathwayGlow > 1.4);

  const finalBloom = computeBloomState(finalSeq, 1.0, true);
  assert.equal(finalBloom.strength, 0);

  const disabledBloom = computeBloomState(heroSeq, 1.0, false);
  assert.equal(disabledBloom.strength, 0);
  assert.ok(disabledBloom.pathwayGlow < morphBloom.pathwayGlow);
});

test('roar climax surges during upward leap and logo sampler returns symmetrical UniPro targets', () => {
  const heroSeq = computeSequenceState(1.0, 0.0);
  const roarSeq = computeSequenceState(1.0, 0.82);
  const finalSeq = computeSequenceState(1.0, 1.0);

  assert.equal(heroSeq.lion.roarIntensity, 0);
  assert.ok(roarSeq.lion.roarIntensity > 0.8, `Expected roar peak around 0.82, got ${roarSeq.lion.roarIntensity}`);
  assert.ok(roarSeq.lion.roarWave > 0.1 && roarSeq.lion.roarWave < 0.9);
  assert.equal(finalSeq.lion.roarIntensity, 0);

  const pts = sampleUniProLogoPoints(600);
  assert.equal(pts.length, 600);
  let hasLeft = false;
  let hasRight = false;
  for (const pt of pts) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y) && Number.isFinite(pt.z));
    assert.ok(Math.abs(pt.x) <= 1 && Math.abs(pt.y) <= 1, 'Logo target must fit normalized [-1, 1] square');
    if (pt.x < -0.2) hasLeft = true;
    if (pt.x > 0.2) hasRight = true;
  }
  assert.ok(hasLeft && hasRight, 'Logo point sampler must cover both symmetrical halves');
});

test('ambient audio engine reacts smoothly to lion stride/morph and silences on pause or mute', () => {
  const heroSeq = computeSequenceState(1.0, 0.0);
  const runSeq = computeSequenceState(1.0, 0.52);
  const morphSeq = computeSequenceState(1.0, 0.86);

  const heroHum = computeAmbientAudioParams(heroSeq, false, true);
  const runHum = computeAmbientAudioParams(runSeq, false, true);
  const morphHum = computeAmbientAudioParams(morphSeq, false, true);

  assert.ok(heroHum.humFreqHz >= 40 && heroHum.humFreqHz <= 80, 'Hum stays in low-frequency range');
  assert.ok(runHum.humGain > heroHum.humGain, 'Running lion increases ambient data hum level');
  assert.ok(runHum.lfoRateHz > heroHum.lfoRateHz, 'Stride accelerates data-processing pulse');
  assert.ok(morphHum.filterCutoffHz > heroHum.filterCutoffHz, 'Circuit morph opens harmonic filter');

  assert.equal(computeAmbientAudioParams(runSeq, true, true).humGain, 0);
  assert.equal(computeAmbientAudioParams(runSeq, false, false).humGain, 0);

  const techChirp = getSequenceChirpProfile('technology');
  const finalChirp = getSequenceChirpProfile('final');
  assert.ok(techChirp.freqsHz.length >= 2);
  assert.ok(finalChirp.freqsHz[finalChirp.freqsHz.length - 1] > techChirp.freqsHz[0]);
});

test('motion blur pass intensifies during high-speed scroll/leap and zeroes when idle, paused, or locked', () => {
  const idle = computeMotionBlurParams({
    scrollSpeed: 0,
    screenVelX: 0,
    screenVelY: 0,
    pounceArc: 0,
    upwardLeap: 0,
    strideActive: 0.8,
    logoLock: 0,
    isPaused: false,
  });
  assert.equal(idle.intensity, 0);
  assert.equal(idle.trailDamp, 0);

  const fastScroll = computeMotionBlurParams({
    scrollSpeed: 0.9,
    screenVelX: 0.04,
    screenVelY: -0.02,
    pounceArc: 0.5,
    upwardLeap: 0,
    strideActive: 1.0,
    logoLock: 0,
    isPaused: false,
  });
  assert.ok(fastScroll.intensity > 0.6);
  assert.ok(fastScroll.radialStrength > 0.015);
  assert.ok(fastScroll.trailDamp > 0.35);
  assert.ok(fastScroll.velX < 0 && fastScroll.velY > 0);

  const paused = computeMotionBlurParams({
    scrollSpeed: 0.9,
    screenVelX: 0.04,
    screenVelY: -0.02,
    pounceArc: 0.5,
    upwardLeap: 0.8,
    strideActive: 1.0,
    logoLock: 0,
    isPaused: true,
  });
  assert.equal(paused.intensity, 0);

  const finalLocked = computeMotionBlurParams({
    scrollSpeed: 0.8,
    screenVelX: 0.02,
    screenVelY: 0,
    pounceArc: 0,
    upwardLeap: 0,
    strideActive: 0,
    logoLock: 1,
    isPaused: false,
  });
  assert.equal(finalLocked.intensity, 0);
});

test('wireframe node scatter triggers on scroll or phase transitions and reforms cleanly at rest', () => {
  const resting = computeNodeScatterIntensity({
    scrollSpeed: 0,
    phasePulse: 0,
    pounceArc: 0,
    upwardLeap: 0,
    ashDissolve: 0,
    logoLock: 0,
    isPaused: false,
  });
  assert.equal(resting, 0);

  const phaseChange = computeNodeScatterIntensity({
    scrollSpeed: 0,
    phasePulse: 0.9,
    pounceArc: 0,
    upwardLeap: 0,
    ashDissolve: 0,
    logoLock: 0,
    isPaused: false,
  });
  assert.ok(phaseChange >= 0.9);

  const scrolling = computeNodeScatterIntensity({
    scrollSpeed: 0.85,
    phasePulse: 0,
    pounceArc: 0,
    upwardLeap: 0,
    ashDissolve: 0,
    logoLock: 0,
    isPaused: false,
  });
  assert.ok(scrolling > 0.7);

  assert.equal(
    computeNodeScatterIntensity({
      scrollSpeed: 0.9,
      phasePulse: 1.0,
      pounceArc: 0.5,
      upwardLeap: 0.5,
      ashDissolve: 0,
      logoLock: 0,
      isPaused: true,
    }),
    0,
  );
  assert.equal(
    computeNodeScatterIntensity({
      scrollSpeed: 0.9,
      phasePulse: 1.0,
      pounceArc: 0,
      upwardLeap: 0,
      ashDissolve: 1.0,
      logoLock: 1.0,
      isPaused: false,
    }),
    0,
  );
});

test('intro biometric laser, EMP shockwave envelope, and roar cinematic FX behave deterministically', () => {
  assert.equal(computeIntroLaserPulse(0.1, 0), 0);
  assert.ok(computeIntroLaserPulse(0.6, 0) > 0.85);
  assert.equal(computeIntroLaserPulse(0.99, 0), 0);
  assert.equal(computeIntroLaserPulse(0.6, 0.05), 0);

  assert.equal(computeShockwaveEnvelope(0), 0);
  assert.ok(computeShockwaveEnvelope(0.45) > 0.7);
  assert.equal(computeShockwaveEnvelope(1), 0);

  const roarPeak = computeRoarCinematicFx(0.95, 0.8, false);
  assert.ok(roarPeak.chromaticAmount > 0.85);
  assert.ok(roarPeak.shakeAmp > 0.03);

  const pausedFx = computeRoarCinematicFx(0.95, 0.8, true);
  assert.equal(pausedFx.chromaticAmount, 0);
  assert.equal(pausedFx.shakeAmp, 0);
});

test('phase accent themes differentiate Education, Technology, and Consulting and count-up formatter eases monotonically', () => {
  assert.equal(getPhaseAccentTheme('education').token, 'amber');
  assert.equal(getPhaseAccentTheme('technology').token, 'sky');
  assert.equal(getPhaseAccentTheme('consulting').token, 'emerald');

  assert.equal(computeCountUpValue(42, 0), '0');
  assert.equal(computeCountUpValue(42, 1), '42');
  const mid = Number(computeCountUpValue(99.98, 0.5, 2));
  assert.ok(mid > 50 && mid < 99.98, `Expected eased mid value above 50%, got ${mid}`);
  assert.equal(computeCountUpValue(99.98, 1.5, 2), '99.98');
});

test('dynamic JSON-LD builder produces granular Service schemas per section and FAQPage schema for FAQ', () => {
  const eduSchema = buildActiveSectionJsonLd('education', 'https://unipro.example/') as {
    '@graph': Array<Record<string, unknown>>;
  };
  const eduServices = eduSchema['@graph'].filter((node) => node['@type'] === 'Service');
  const categories = eduServices.map((node) => String(node.category));
  assert.deepEqual(categories, ['CRM', 'ERP', 'SaaS', 'AI Agents']);
  assert.ok(eduServices.every((node) => Boolean(node['@id']) && Boolean(node.offers) && Boolean(node.serviceOutput)));
  assert.ok(eduSchema['@graph'].some((node) => node['@type'] === 'OfferCatalog'));

  const techSchema = buildActiveSectionJsonLd('technology', 'https://unipro.example/') as {
    '@graph': Array<Record<string, unknown>>;
  };
  assert.ok(
    techSchema['@graph'].some(
      (node) => node['@type'] === 'Service' && String(node.name).includes('E-Commerce'),
    ),
  );

  const consultingSchema = buildActiveSectionJsonLd('consulting', 'https://unipro.example/') as {
    '@graph': Array<Record<string, unknown>>;
  };
  assert.ok(
    consultingSchema['@graph'].some(
      (node) => node['@type'] === 'Service' && node.category === 'Custom IT Services',
    ),
  );

  const faqSchema = buildActiveSectionJsonLd('faq', 'https://unipro.example/') as {
    '@graph': Array<Record<string, unknown>>;
  };
  const faqNode = faqSchema['@graph'].find((node) => node['@type'] === 'FAQPage') as {
    mainEntity: unknown[];
  };
  assert.ok(faqNode);
  assert.equal(faqNode.mainEntity.length, FAQ_ITEMS.length);

  const eduMeta = getActiveSectionSeoMeta('education', 'https://unipro.example/');
  assert.ok(eduMeta.title.includes('CRM, ERP, SaaS'));
  assert.equal(eduMeta.canonicalUrl, 'https://unipro.example/');
});
