import { useCallback, useEffect, useRef, useState } from 'react';
import { ConsultationModal } from './components/ConsultationModal';
import { ControlDock } from './components/ControlDock';
import { PointerReticle } from './components/PointerReticle';
import { ScrollChapters } from './components/ScrollChapters';
import { StageCompass } from './components/StageCompass';
import { TopBar } from './components/TopBar';
import {
  buildActiveSectionJsonLd,
  getActiveSectionSeoMeta,
  type ActiveSectionId,
} from './seo/structuredData';
import { mountUniProScene, type UniProSceneHandle } from './three/UniProScene';
import {
  computeSequenceState,
  SECTION_TARGETS,
  type FinishPreset,
  type SequencePhase,
} from './three/uniproBlueprint';

const COMPASS_CIRCUMFERENCE = 2 * Math.PI * 14;

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneHandleRef = useRef<UniProSceneHandle | null>(null);
  const hudConnectorSvgRef = useRef<SVGSVGElement | null>(null);
  const hudConnectorPathRef = useRef<SVGPathElement | null>(null);
  const hudConnectorReticleRef = useRef<SVGGElement | null>(null);
  const compassArcRef = useRef<SVGCircleElement | null>(null);
  const activePhaseRef = useRef<SequencePhase>('hero');
  const isFaqActiveRef = useRef<boolean>(false);
  const hasScrolledRef = useRef<boolean>(false);

  const [activePhase, setActivePhase] = useState<SequencePhase>('hero');
  const [activeSection, setActiveSection] = useState<ActiveSectionId>('hero');
  const [hasScrolled, setHasScrolled] = useState<boolean>(false);
  const [finalReady, setFinalReady] = useState<boolean>(false);
  const [finishPreset, setFinishPreset] = useState<FinishPreset>('metallic');
  const [bloomEnabled, setBloomEnabled] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [orbitEnabled, setOrbitEnabled] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [consultationOpen, setConsultationOpen] = useState<boolean>(false);
  const [webglFallback, setWebglFallback] = useState<boolean>(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const handle = mountUniProScene(mount, {
      autostart: autostart || prefersReducedMotion,
      callbacks: {
        onPhaseChange: (phase, _label, _introDone, isFinalReady) => {
          activePhaseRef.current = phase;
          setActivePhase(phase);
          if (!hasScrolledRef.current && !isFaqActiveRef.current) {
            setActiveSection(phase);
          }
          setFinalReady(isFinalReady);
        },
        onLionScreenAnchor: (xPct, yPct, visible) => {
          const svg = hudConnectorSvgRef.current;
          const path = hudConnectorPathRef.current;
          const reticle = hudConnectorReticleRef.current;
          if (!svg || !path || !reticle) return;

          const phase = activePhaseRef.current;
          const showHud =
            visible &&
            hasScrolledRef.current &&
            !isFaqActiveRef.current &&
            (phase === 'education' || phase === 'technology' || phase === 'consulting');

          if (!showHud) {
            svg.style.opacity = '0';
            return;
          }

          const sx = phase === 'technology' ? 720 : 280;
          const sy = 500;
          const ex = xPct * 10;
          const ey = yPct * 10;
          const mx = (sx + ex) * 0.5;
          path.setAttribute(
            'd',
            `M ${sx.toFixed(1)} ${sy} C ${mx.toFixed(1)} ${sy}, ${mx.toFixed(1)} ${ey.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`,
          );
          reticle.setAttribute('transform', `translate(${ex.toFixed(1)} ${ey.toFixed(1)})`);
          svg.style.opacity = '1';
        },
        onWebGLFallback: () => {
          setWebglFallback(true);
        },
      },
    });

    sceneHandleRef.current = handle;

    const updateScroll = () => {
      const identityEl = document.getElementById('identity');
      const faqEl = document.getElementById('faq');
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const logoScrollMax = identityEl && identityEl.offsetTop > 0 ? identityEl.offsetTop : maxScroll;
      const logoProgress = Math.max(0, Math.min(1, window.scrollY / logoScrollMax));
      const fullProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      const scrolled = window.scrollY > 18 || logoProgress > 0.015;
      const faqInView = Boolean(faqEl && window.scrollY >= faqEl.offsetTop - window.innerHeight * 0.42);

      isFaqActiveRef.current = faqInView;
      hasScrolledRef.current = scrolled;
      setHasScrolled(scrolled);
      const immediateSection: ActiveSectionId = faqInView
        ? 'faq'
        : scrolled
          ? computeSequenceState(1, logoProgress).phase
          : activePhaseRef.current;
      setActiveSection(immediateSection);
      handle.setScrollProgress(logoProgress);

      if (compassArcRef.current) {
        compassArcRef.current.style.strokeDashoffset = (
          COMPASS_CIRCUMFERENCE *
          (1 - fullProgress)
        ).toFixed(2);
      }
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      window.removeEventListener('keydown', onKeyDown);
      handle.dispose();
      sceneHandleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const pageUrl = `${window.location.origin}${window.location.pathname}`;
    const payload = buildActiveSectionJsonLd(activeSection, pageUrl);
    const seoMeta = getActiveSectionSeoMeta(activeSection, pageUrl);

    const scriptId = 'unipro-dynamic-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(payload);
    scriptEl.setAttribute('data-active-section', activeSection);

    document.title = seoMeta.title;

    const updateMeta = (selector: string, content: string) => {
      const meta = document.querySelector<HTMLMetaElement>(selector);
      if (meta) {
        meta.setAttribute('content', content);
      }
    };
    updateMeta('meta[name="description"]', seoMeta.description);
    updateMeta('meta[property="og:title"]', seoMeta.title);
    updateMeta('meta[property="og:description"]', seoMeta.description);

    let canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.rel = 'canonical';
      canonicalEl.id = 'unipro-dynamic-canonical';
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = seoMeta.canonicalUrl;
  }, [activeSection]);

  useEffect(() => {
    return () => {
      document.getElementById('unipro-dynamic-jsonld')?.remove();
      document.getElementById('unipro-dynamic-canonical')?.remove();
    };
  }, []);

  const handleNavigateSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectPhase = useCallback((phase: SequencePhase) => {
    const target = SECTION_TARGETS.find((t) => t.id === phase);
    if (!target) return;
    const identityEl = document.getElementById('identity');
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const logoScrollMax = identityEl && identityEl.offsetTop > 0 ? identityEl.offsetTop : maxScroll;
    window.scrollTo({
      top: Math.round(target.scrollRatio * logoScrollMax),
      behavior: 'smooth',
    });
  }, []);

  const handleSelectFinish = useCallback((preset: FinishPreset) => {
    setFinishPreset(preset);
    sceneHandleRef.current?.setFinishPreset(preset);
  }, []);

  const handleToggleBloom = useCallback(() => {
    setBloomEnabled((prev) => {
      const next = !prev;
      sceneHandleRef.current?.setBloomEnabled(next);
      return next;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      sceneHandleRef.current?.setSoundEnabled(next);
      return next;
    });
  }, []);

  const handleToggleOrbit = useCallback(() => {
    setOrbitEnabled((prev) => {
      const next = !prev;
      sceneHandleRef.current?.setOrbitEnabled(next);
      return next;
    });
  }, []);

  const handleResetCamera = useCallback(() => {
    sceneHandleRef.current?.resetCamera();
  }, []);

  const handleTogglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      sceneHandleRef.current?.setPaused(next);
      return next;
    });
  }, []);

  const handleReplayIntro = useCallback(() => {
    isFaqActiveRef.current = false;
    setOrbitEnabled(false);
    setIsPaused(false);
    setFinalReady(false);
    setActiveSection('opening');
    sceneHandleRef.current?.setPaused(false);
    sceneHandleRef.current?.setOrbitEnabled(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    sceneHandleRef.current?.replayIntro();
  }, []);

  return (
    <div className="relative min-h-screen bg-[#02040a] text-slate-100">
      {/* Isolated WebGL Viewport Mount Container */}
      <div
        ref={canvasMountRef}
        data-testid="unipro-3d-viewport"
        className={`fixed inset-0 z-0 h-screen w-screen ${orbitEnabled ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
      />

      {/* Graceful Static Fallback if WebGL is unavailable */}
      {webglFallback && (
        <div className="fixed inset-0 z-0 flex items-center justify-center bg-[#0b3880] p-8">
          <img
            src="/assets/aistudio/IMG_20261116_092638_269_1726974b.jpg"
            alt="UniPro Official Circuit Lion Logo"
            referrerPolicy="no-referrer"
            className="max-h-[70vh] max-w-[70vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      <TopBar
        activeSection={activeSection}
        visible={hasScrolled}
        onNavigateSection={handleNavigateSection}
        onOpenConsultation={() => setConsultationOpen(true)}
      />

      <StageCompass
        activePhase={activePhase}
        visible={hasScrolled}
        progressArcRef={compassArcRef}
        onSelectPhase={handleSelectPhase}
      />

      <ScrollChapters
        activePhase={activePhase}
        hasScrolled={hasScrolled}
        finalReady={finalReady}
        hudConnectorSvgRef={hudConnectorSvgRef}
        hudConnectorPathRef={hudConnectorPathRef}
        hudConnectorReticleRef={hudConnectorReticleRef}
        onExploreStart={() => handleSelectPhase('education')}
        onSelectPhase={handleSelectPhase}
        onReplaySequence={handleReplayIntro}
        onOpenConsultation={() => setConsultationOpen(true)}
      />

      <PointerReticle />

      <ControlDock
        activeSection={activeSection}
        finishPreset={finishPreset}
        bloomEnabled={bloomEnabled}
        soundEnabled={soundEnabled}
        orbitEnabled={orbitEnabled}
        isPaused={isPaused}
        isCollapsed={dockCollapsed}
        visible={hasScrolled}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        onSelectPhase={handleSelectPhase}
        onSelectFaq={() => handleNavigateSection('faq')}
        onSelectFinish={handleSelectFinish}
        onToggleBloom={handleToggleBloom}
        onToggleSound={handleToggleSound}
        onToggleOrbit={handleToggleOrbit}
        onResetCamera={handleResetCamera}
        onTogglePause={handleTogglePause}
        onReplayIntro={handleReplayIntro}
      />

      <ConsultationModal
        open={consultationOpen}
        onClose={() => setConsultationOpen(false)}
      />
    </div>
  );
}
