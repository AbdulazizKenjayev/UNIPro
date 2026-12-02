import { useEffect, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { ArrowDown, ArrowRight, ChevronDown, RotateCcw } from 'lucide-react';
import { FAQ_ITEMS } from '../seo/structuredData';
import {
  computeCountUpValue,
  getPhaseAccentTheme,
  type SequencePhase,
} from '../three/uniproBlueprint';

interface ScrollChaptersProps {
  activePhase: SequencePhase;
  hasScrolled: boolean;
  finalReady: boolean;
  hudConnectorSvgRef: RefObject<SVGSVGElement | null>;
  hudConnectorPathRef: RefObject<SVGPathElement | null>;
  hudConnectorReticleRef: RefObject<SVGGElement | null>;
  onExploreStart: () => void;
  onSelectPhase: (phase: SequencePhase) => void;
  onReplaySequence: () => void;
  onOpenConsultation: () => void;
}

interface CountUpMetricProps {
  target: number;
  decimals?: number;
  suffix?: string;
  active: boolean;
}

function CountUpMetric({ target, decimals = 0, suffix = '', active }: CountUpMetricProps) {
  const [display, setDisplay] = useState<string>(() => computeCountUpValue(target, 1, decimals));

  useEffect(() => {
    if (!active) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reducedMotion) {
      setDisplay(computeCountUpValue(target, 1, decimals));
      return;
    }

    let rafId = 0;
    const durationMs = 820;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      setDisplay(computeCountUpValue(target, 0.45 + progress * 0.55, decimals));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    setDisplay(computeCountUpValue(target, 0.45, decimals));
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [active, target, decimals]);

  return (
    <div className="font-mono-tabular text-xl font-bold text-white">
      {display}
      {suffix}
    </div>
  );
}

function updateCardLightTrace(e: ReactPointerEvent<HTMLDivElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
  e.currentTarget.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
}

const CORE_CAPABILITIES: ReadonlyArray<{
  id: SequencePhase;
  index: string;
  title: string;
  metric: string;
  accentClass: string;
}> = [
  {
    id: 'education',
    index: '01',
    title: 'CRM · ERP · SaaS · AI Agents',
    metric: '8+ Yrs / 40+ Team',
    accentClass: 'text-amber-300',
  },
  {
    id: 'technology',
    index: '02',
    title: 'E-Commerce · Marketplace · Landing',
    metric: '120+ Local · 60+ Global',
    accentClass: 'text-sky-300',
  },
  {
    id: 'consulting',
    index: '03',
    title: 'SEO · Meta & Google Ads · IT',
    metric: '20+ Local · 4 Global Partners',
    accentClass: 'text-emerald-300',
  },
];

interface CircuitDividerProps {
  accentHex: string;
  visible: boolean;
  reverse?: boolean;
}

function CircuitDivider({ accentHex, visible, reverse = false }: CircuitDividerProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 -translate-y-1/2 px-4 sm:px-6 transition-opacity duration-500 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="mx-auto max-w-[1260px] overflow-hidden">
        <svg
          viewBox="0 0 1200 28"
          preserveAspectRatio="xMidYMid slice"
          className="h-7 w-full"
        >
          {/* Base symmetrical PCB trace lines with 45-degree bends */}
          <path
            d="M 24 14 L 220 14 L 238 6 L 430 6 L 446 14 L 580 14 M 620 14 L 754 14 L 770 22 L 962 22 L 980 14 L 1176 14"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.22"
            strokeWidth="1.25"
          />
          <path
            d="M 110 14 L 128 22 L 310 22 L 326 14 L 410 14 M 790 14 L 874 14 L 890 6 L 1072 6 L 1090 14"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.14"
            strokeWidth="1"
          />

          {/* Subtle travelling light signal along primary circuit trace */}
          <path
            d="M 24 14 L 220 14 L 238 6 L 430 6 L 446 14 L 580 14 M 620 14 L 754 14 L 770 22 L 962 22 L 980 14 L 1176 14"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.72"
            strokeWidth="1.5"
            strokeLinecap="round"
            className={`circuit-trace-packet ${reverse ? 'circuit-trace-packet--reverse' : ''}`}
          />

          {/* Left & inner-left junction nodes */}
          <circle cx="24" cy="14" r="3" fill="none" stroke={accentHex} strokeOpacity="0.55" strokeWidth="1.2" />
          <circle cx="24" cy="14" r="1.2" fill={accentHex} fillOpacity="0.8" />
          <circle cx="220" cy="14" r="2" fill={accentHex} fillOpacity="0.45" />
          <circle cx="310" cy="22" r="2.2" fill="none" stroke={accentHex} strokeOpacity="0.4" strokeWidth="1" />
          <circle cx="430" cy="6" r="2.2" fill={accentHex} fillOpacity="0.6" />
          <circle cx="485" cy="14" r="2.4" fill="none" stroke={accentHex} strokeOpacity="0.55" strokeWidth="1.1" />
          <circle cx="485" cy="14" r="1" fill={accentHex} fillOpacity="0.85" />

          {/* Center geometric coupler node */}
          <rect
            x="595"
            y="9"
            width="10"
            height="10"
            transform="rotate(45 600 14)"
            fill="#041029"
            stroke={accentHex}
            strokeOpacity="0.65"
            strokeWidth="1.25"
          />
          <circle cx="600" cy="14" r="1.6" fill={accentHex} fillOpacity="0.9" />

          {/* Right & inner-right junction nodes */}
          <circle cx="715" cy="14" r="2.4" fill="none" stroke={accentHex} strokeOpacity="0.55" strokeWidth="1.1" />
          <circle cx="715" cy="14" r="1" fill={accentHex} fillOpacity="0.85" />
          <circle cx="770" cy="22" r="2.2" fill={accentHex} fillOpacity="0.6" />
          <circle cx="890" cy="6" r="2.2" fill="none" stroke={accentHex} strokeOpacity="0.4" strokeWidth="1" />
          <circle cx="980" cy="14" r="2" fill={accentHex} fillOpacity="0.45" />
          <circle cx="1176" cy="14" r="3" fill="none" stroke={accentHex} strokeOpacity="0.55" strokeWidth="1.2" />
          <circle cx="1176" cy="14" r="1.2" fill={accentHex} fillOpacity="0.8" />
        </svg>
      </div>
    </div>
  );
}

export function ScrollChapters({
  activePhase,
  hasScrolled,
  finalReady,
  hudConnectorSvgRef,
  hudConnectorPathRef,
  hudConnectorReticleRef,
  onExploreStart,
  onSelectPhase,
  onReplaySequence,
  onOpenConsultation,
}: ScrollChaptersProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  const eduVisible = hasScrolled && activePhase === 'education';
  const techVisible = hasScrolled && activePhase === 'technology';
  const consultVisible = hasScrolled && activePhase === 'consulting';
  const finalVisible = hasScrolled && activePhase === 'final' && finalReady;

  const theme = getPhaseAccentTheme(activePhase);
  const connectorStroke = theme.strokeHex;

  return (
    <main className="relative z-10 pointer-events-none">
      {/* Live 3D-to-HUD Spatial Telemetry Connector (desktop non-occluding overlay) */}
      <svg
        ref={hudConnectorSvgRef}
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 hidden h-screen w-screen opacity-0 transition-opacity duration-300 md:block"
      >
        <path
          ref={hudConnectorPathRef}
          d="M 280 500 L 600 500"
          fill="none"
          stroke={connectorStroke}
          strokeOpacity="0.48"
          strokeWidth="1.25"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <g ref={hudConnectorReticleRef} transform="translate(600 500)">
          <circle
            r="12"
            fill="none"
            stroke={connectorStroke}
            strokeOpacity="0.68"
            strokeWidth="1.2"
            vectorEffect="non-scaling-stroke"
          />
          <circle r="3" fill={connectorStroke} fillOpacity="0.92" />
        </g>
      </svg>

      {/* Chapter 1: Initial Viewport — dark void with ONLY glowing lion eyes + subtle light-beam scroll cue */}
      <section
        id="hero"
        aria-label="UniPro IT Company Hero"
        className="relative mx-auto flex min-h-screen max-w-[1380px] flex-col items-center justify-end px-6 pb-10 pt-24"
      >
        <h1 className="sr-only">UniPro — Full-Cycle IT Engineering, AI Systems &amp; Digital Growth</h1>

        <div
          className={`flex flex-col items-center gap-2.5 transition-all duration-500 ease-out ${
            !hasScrolled
              ? 'pointer-events-auto translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-4 opacity-0'
          }`}
        >
          <div className="relative h-9 w-px overflow-hidden bg-sky-200/15" aria-hidden="true">
            <div className="scroll-cue-beam h-4 w-full bg-gradient-to-b from-transparent via-sky-300 to-white" />
          </div>
          <button
            type="button"
            onClick={onExploreStart}
            aria-label="Scroll to awaken the lion and explore UniPro IT services"
            className="inline-flex items-center gap-2 rounded-lg border border-sky-300/20 bg-[#040d21]/80 px-3.5 py-1.5 text-xs font-medium text-sky-100/90 transition-colors hover:border-sky-300/45 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <span>Scroll to awaken</span>
            <ArrowDown className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Chapter 2: Enterprise Systems, SaaS & AI Agents (Amber Theme — Lion Running Stage 01) */}
      <section
        id="education"
        aria-label="Enterprise Systems and AI Engineering"
        className="relative mx-auto flex min-h-screen max-w-[1380px] items-end pb-24 md:items-center md:justify-between md:gap-8 md:py-24 md:pr-20 px-6 overflow-x-clip"
      >
        <CircuitDivider accentHex="#fbbf24" visible={hasScrolled} />
        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(251, 191, 36, 0.72)' } as CSSProperties}
          className={`hud-trace-card hud-trace-card--amber hud-corners fixed bottom-20 left-4 right-4 mx-auto max-w-[360px] rounded-xl border border-amber-300/25 bg-[#060f24]/92 p-4 shadow-2xl transition-all duration-500 ease-out md:relative md:bottom-auto md:left-auto md:right-auto md:mx-0 md:max-w-[388px] md:p-6 ${
            eduVisible ? 'pointer-events-auto translate-y-0 md:translate-x-0 opacity-100' : 'pointer-events-none translate-y-6 md:translate-y-0 md:-translate-x-10 opacity-0'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono-tabular text-xs font-medium text-amber-300">01. Enterprise IT &amp; AI</p>
            <svg viewBox="0 0 64 16" className="h-4 w-16" aria-hidden="true">
              <rect x="2" y="10" width="6" height="6" rx="1" fill="#fbbf24" fillOpacity="0.45" />
              <rect x="13" y="7" width="6" height="9" rx="1" fill="#fbbf24" fillOpacity="0.62" />
              <rect x="24" y="5" width="6" height="11" rx="1" fill="#fbbf24" fillOpacity="0.78" />
              <rect x="35" y="3" width="6" height="13" rx="1" fill="#fbbf24" fillOpacity="0.9" />
              <rect x="46" y="1" width="6" height="15" rx="1" fill="#fcd34d" />
            </svg>
          </div>

          <h2 className="mt-1.5 font-display text-lg sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
            CRM, ERP, SaaS &amp; Autonomous AI Agents
          </h2>
          <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">
            Over 8 years engineering mission-critical CRM pipelines, multi-branch ERP suites, scalable SaaS products, and autonomous AI agents built for speed, security, and uptime.
          </p>

          <div className="mt-3 divide-y divide-amber-200/15 border-t border-amber-200/15 text-xs">
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="font-medium text-slate-100">Custom CRM &amp; ERP</span>
              <span className="font-mono-tabular text-amber-200/90">Sales · Inventory · Finance</span>
            </div>
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="font-medium text-slate-100">Multi-Tenant SaaS</span>
              <span className="font-mono-tabular text-amber-200/90">Cloud APIs · 99.9% SLA</span>
            </div>
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="font-medium text-slate-100">Autonomous AI Agents</span>
              <span className="font-mono-tabular text-amber-200/90">24/7 Workflow Automation</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-4 border-t border-amber-200/15 pt-3">
            <div>
              <CountUpMetric target={8} suffix="+" active={eduVisible} />
              <div className="mt-0.5 text-xs text-slate-300">Years IT Experience</div>
            </div>
            <div>
              <CountUpMetric target={40} suffix="+" active={eduVisible} />
              <div className="mt-0.5 text-xs text-slate-300">All-Domain IT Specialists</div>
            </div>
          </div>
        </div>

        {/* Complementary Right-Side Prestige & Engineering Quality Card (Desktop, leaves center lion open) */}
        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(251, 191, 36, 0.55)' } as CSSProperties}
          className={`hud-trace-card hud-trace-card--amber hud-corners hidden md:block w-[332px] rounded-xl border border-amber-300/20 bg-[#060f24]/90 p-5 shadow-2xl transition-all duration-500 ease-out ${
            eduVisible ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none translate-x-10 opacity-0'
          }`}
        >
          <p className="font-mono-tabular text-xs font-medium text-amber-300">Engineering Quality Standard</p>
          <h3 className="mt-1.5 font-display text-lg font-bold tracking-tight text-white [text-wrap:balance]">
            Enterprise Reliability in Every Release
          </h3>
          <div className="mt-3 divide-y divide-amber-200/15 text-xs leading-relaxed text-slate-300">
            <p className="py-2">
              <span className="font-semibold text-white">Clean, Audited Architecture:</span> Strict peer code reviews, automated QA testing, and CI/CD staging pipelines on every sprint.
            </p>
            <p className="py-2">
              <span className="font-semibold text-white">Security &amp; Full IP Ownership:</span> Role-based access control, encrypted infrastructure, and strict NDA protection from day one.
            </p>
            <p className="pt-2">
              <span className="font-semibold text-white">24/7 SLA Partnership:</span> Dedicated post-launch monitoring, performance tuning, and long-term technical scaling.
            </p>
          </div>
        </div>
      </section>

      {/* Chapter 3: Commerce, Web Engineering & Digital Growth (Electric Cyan Theme — Lion Running Stage 02) */}
      <section
        id="technology"
        aria-label="E-Commerce, Marketplaces, SEO and Performance Ads"
        className="relative mx-auto flex min-h-screen max-w-[1380px] items-end pb-24 md:items-center md:justify-between md:gap-8 md:py-24 md:pr-20 px-6 overflow-x-clip"
      >
        <CircuitDivider accentHex="#38bdf8" visible={hasScrolled} reverse />

        {/* Complementary Left-Side Full-Spectrum IT Services Card (Desktop, leaves center lion open) */}
        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(56, 189, 248, 0.55)' } as CSSProperties}
          className={`hud-trace-card hud-corners hidden md:block w-[332px] rounded-xl border border-sky-300/20 bg-[#05132d]/90 p-5 shadow-2xl transition-all duration-500 ease-out ${
            techVisible ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none -translate-x-10 opacity-0'
          }`}
        >
          <p className="font-mono-tabular text-xs font-medium text-sky-300">Complete IT Ecosystem</p>
          <h3 className="mt-1.5 font-display text-lg font-bold tracking-tight text-white [text-wrap:balance]">
            Every Modern IT Service Under One Roof
          </h3>
          <div className="mt-3 divide-y divide-sky-200/15 text-xs leading-relaxed text-slate-300">
            <p className="py-2">
              <span className="font-semibold text-white">Web, Mobile &amp; Cloud:</span> High-load web portals, iOS &amp; Android apps, microservices, and automated DevOps cloud infrastructure.
            </p>
            <p className="py-2">
              <span className="font-semibold text-white">UI/UX &amp; Conversion Design:</span> Research-backed product design systems crafted for clarity, speed, and measurable user retention.
            </p>
            <p className="pt-2">
              <span className="font-semibold text-white">Full-Funnel Digital Growth:</span> Technical SEO, Schema.org indexing, Meta Ads, and Google Ads aligned directly with your CRM.
            </p>
          </div>
        </div>

        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(56, 189, 248, 0.72)' } as CSSProperties}
          className={`hud-trace-card hud-corners fixed bottom-20 left-4 right-4 mx-auto max-w-[360px] rounded-xl border border-sky-300/25 bg-[#05132d]/92 p-4 shadow-2xl transition-all duration-500 ease-out md:relative md:bottom-auto md:left-auto md:right-auto md:mx-0 md:max-w-[388px] md:p-6 ${
            techVisible ? 'pointer-events-auto translate-y-0 md:translate-x-0 opacity-100' : 'pointer-events-none translate-y-6 md:translate-y-0 md:translate-x-10 opacity-0'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono-tabular text-xs font-medium text-sky-300">02. Commerce &amp; Growth</p>
            <svg viewBox="0 0 64 16" className="h-4 w-16" aria-hidden="true">
              <polyline
                points="2,11 12,11 18,4 25,13 33,6 42,9 50,3 62,8"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <h2 className="mt-1.5 font-display text-lg sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
            E-Commerce, Marketplaces, SEO &amp; Paid Ads
          </h2>
          <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">
            High-converting Landing pages, E-Commerce platforms, and multi-vendor Marketplaces engineered for Core Web Vitals speed, paired with technical SEO, Meta Ads, and Google Ads.
          </p>

          <div className="mt-3 divide-y divide-sky-200/15 border-t border-sky-200/15 text-xs">
            <div className="flex items-center justify-between gap-2 py-1.5">
              <span className="font-medium text-slate-100 whitespace-nowrap">E-Commerce &amp; Marketplaces</span>
              <span className="font-mono-tabular text-sky-200/90 whitespace-nowrap">Stores · Payments</span>
            </div>
            <div className="flex items-center justify-between gap-2 py-1.5">
              <span className="font-medium text-slate-100 whitespace-nowrap">Landing Pages &amp; Portals</span>
              <span className="font-mono-tabular text-sky-200/90 whitespace-nowrap">Sub-Second Speed</span>
            </div>
            <div className="flex items-center justify-between gap-2 py-1.5">
              <span className="font-medium text-slate-100 whitespace-nowrap">SEO, Meta &amp; Google Ads</span>
              <span className="font-mono-tabular text-sky-200/90 whitespace-nowrap">ROI Acquisition</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-4 border-t border-sky-200/15 pt-3">
            <div>
              <CountUpMetric target={120} suffix="+" active={techVisible} />
              <div className="mt-0.5 text-xs text-slate-300">Local Projects Shipped</div>
            </div>
            <div>
              <CountUpMetric target={60} suffix="+" active={techVisible} />
              <div className="mt-0.5 text-xs text-slate-300">Global Projects Shipped</div>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 4: Partners, Team & Full-Spectrum IT Services (Platinum-Emerald Theme — Lion Running Stage 03) */}
      <section
        id="consulting"
        aria-label="Partner Network and Multidisciplinary IT Team"
        className="relative mx-auto flex min-h-screen max-w-[1380px] items-end pb-24 md:items-center md:justify-between md:gap-8 md:py-24 md:pr-20 px-6 overflow-x-clip"
      >
        <CircuitDivider accentHex="#34d399" visible={hasScrolled} />
        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(52, 211, 153, 0.72)' } as CSSProperties}
          className={`hud-trace-card hud-trace-card--emerald hud-corners fixed bottom-20 left-4 right-4 mx-auto max-w-[360px] rounded-xl border border-emerald-300/25 bg-[#051a2d]/92 p-4 shadow-2xl transition-all duration-500 ease-out md:relative md:bottom-auto md:left-auto md:right-auto md:mx-0 md:max-w-[388px] md:p-6 ${
            consultVisible ? 'pointer-events-auto translate-y-0 md:translate-x-0 opacity-100' : 'pointer-events-none translate-y-6 md:translate-y-0 md:-translate-x-10 opacity-0'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono-tabular text-xs font-medium text-emerald-300">03. Partners &amp; Team</p>
            <svg viewBox="0 0 64 16" className="h-4 w-16" aria-hidden="true">
              <path
                d="M2 13 C 16 12, 26 9, 38 6 T 62 2"
                fill="none"
                stroke="#34d399"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <circle cx="24" cy="9" r="2" fill="#6ee7b7" />
              <circle cx="44" cy="5" r="2" fill="#6ee7b7" />
              <circle cx="60" cy="2.5" r="2.2" fill="#d1fae5" />
            </svg>
          </div>

          <h2 className="mt-1.5 font-display text-lg sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
            Trusted Partners &amp; 40+ IT Specialists
          </h2>
          <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">
            Senior architects, full-stack engineers, AI researchers, UI/UX designers, QA automation leads, DevOps, and marketers delivering complete end-to-end IT solutions.
          </p>

          <div className="mt-3 divide-y divide-emerald-200/15 border-t border-emerald-200/15 text-xs">
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="font-medium text-slate-100">Multidisciplinary In-House Pods</span>
              <span className="font-mono-tabular text-emerald-200/90">Dev · AI · UI/UX · QA</span>
            </div>
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="font-medium text-slate-100">2-Week Agile Delivery</span>
              <span className="font-mono-tabular text-emerald-200/90">Weekly Live Demos</span>
            </div>
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span className="font-medium text-slate-100">Custom IT &amp; Integrations</span>
              <span className="font-mono-tabular text-emerald-200/90">180+ Shipped Systems</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-4 border-t border-emerald-200/15 pt-3">
            <div>
              <CountUpMetric target={20} suffix="+" active={consultVisible} />
              <div className="mt-0.5 text-xs text-slate-300">Local Partner Companies</div>
            </div>
            <div>
              <CountUpMetric target={4} active={consultVisible} />
              <div className="mt-0.5 text-xs text-slate-300">International Partners</div>
            </div>
          </div>
        </div>

        {/* Complementary Right-Side Market Authority Card (Desktop, leaves center lion open) */}
        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(52, 211, 153, 0.55)' } as CSSProperties}
          className={`hud-trace-card hud-trace-card--emerald hud-corners hidden md:block w-[332px] rounded-xl border border-emerald-300/20 bg-[#051a2d]/90 p-5 shadow-2xl transition-all duration-500 ease-out ${
            consultVisible ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none translate-x-10 opacity-0'
          }`}
        >
          <p className="font-mono-tabular text-xs font-medium text-emerald-300">Why Leaders Choose UniPro</p>
          <h3 className="mt-1.5 font-display text-lg font-bold tracking-tight text-white [text-wrap:balance]">
            Proven Across 180+ Local &amp; Global Launches
          </h3>
          <div className="mt-3 divide-y divide-emerald-200/15 text-xs leading-relaxed text-slate-300">
            <p className="py-2">
              <span className="font-semibold text-white">One Accountable Partner:</span> Eliminate fragmented freelancers—strategy, engineering, AI, and marketing operate as one unit.
            </p>
            <p className="py-2">
              <span className="font-semibold text-white">Transparent Roadmaps:</span> Fixed milestones, real-time staging access, and clear ROI benchmarks at every sprint.
            </p>
            <p className="pt-2">
              <span className="font-semibold text-white">Built to Outlast Trends:</span> Maintainable, documented software trusted by regional leaders and global enterprises.
            </p>
          </div>
        </div>
      </section>

      {/* Chapter 5: Final Stage — Full IT Services Matrix & Consultation CTA */}
      <section
        id="identity"
        aria-label="Full IT Services and Consultation"
        className="relative mx-auto flex min-h-screen max-w-[1380px] flex-col justify-end px-6 pb-24 pt-24 md:flex-row md:items-end md:justify-between md:pr-20 overflow-x-clip"
      >
        <CircuitDivider accentHex="#7dd3fc" visible={hasScrolled} reverse />
        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(125, 211, 252, 0.72)' } as CSSProperties}
          className={`hud-trace-card hud-corners max-w-[392px] rounded-xl border border-blue-200/25 bg-[#071d45]/92 p-5 shadow-2xl transition-all duration-500 ease-out ${
            finalVisible ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none -translate-x-10 opacity-0'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
            <span>8+ Years in IT</span>
            <span aria-hidden="true">·</span>
            <span>180+ Local &amp; Global Projects</span>
          </div>
          <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight text-white [text-wrap:balance]">
            Full-Spectrum IT Solutions Built to Scale
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            CRM, ERP, SaaS, AI agents, E-Commerce, Marketplaces, Landing pages, SEO, Meta &amp; Google Ads, plus complete custom IT services from our 40+ specialist team—trusted by 20+ local and 4 international partners for uncompromising software quality.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenConsultation}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
            >
              <span>Request Consultation</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onReplaySequence}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/20 bg-[#0b2556] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replay Sequence</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed IT Practice Directory (zero static pill boxes) */}
        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(125, 211, 252, 0.55)' } as CSSProperties}
          className={`hud-trace-card hud-corners mt-4 w-full max-w-[388px] rounded-xl border border-blue-200/25 bg-[#071d45]/92 p-4 shadow-2xl transition-all duration-500 ease-out md:mt-0 ${
            finalVisible ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none translate-x-10 opacity-0'
          }`}
        >
          <div className="text-xs font-semibold text-white">UniPro IT Capabilities &amp; Track Record</div>
          <div className="mt-2.5 divide-y divide-blue-200/15">
            {CORE_CAPABILITIES.map((pillar) => (
              <button
                key={pillar.id}
                type="button"
                onClick={() => onSelectPhase(pillar.id)}
                className="flex w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
              >
                <span className="flex items-center gap-2 text-xs text-slate-200">
                  <span className={`font-mono-tabular font-semibold ${pillar.accentClass}`}>{pillar.index}</span>
                  <span>{pillar.title}</span>
                </span>
                <span className="font-mono-tabular shrink-0 text-[11px] font-medium text-slate-300">
                  {pillar.metric}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Chapter 6: Frequently Asked Questions (Dynamic Expandable IT & Methodology Accordion) */}
      <section
        id="faq"
        aria-label="Frequently Asked Questions"
        className="relative mx-auto flex min-h-screen max-w-[1380px] items-center justify-center px-6 pt-24 pb-28 overflow-x-clip"
      >
        <CircuitDivider accentHex="#38bdf8" visible={hasScrolled} />
        <div
          onPointerMove={updateCardLightTrace}
          style={{ '--hud-corner-color': 'rgba(56, 189, 248, 0.72)' } as CSSProperties}
          className="hud-trace-card hud-corners pointer-events-auto w-full max-w-[780px] rounded-xl border border-blue-200/25 bg-[#061638]/94 p-5 sm:p-8 shadow-2xl"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-blue-200/15 pb-4">
            <div>
              <p className="font-mono-tabular text-xs font-medium text-sky-300">
                04. IT Architecture &amp; Process
              </p>
              <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
                Frequently Asked Questions
              </h2>
            </div>
            <p className="text-xs text-slate-300 max-w-[300px]">
              Clear answers on UniPro&apos;s Agile sprint delivery, CRM/ERP/SaaS engineering, AI agents, and growth marketing.
            </p>
          </div>

          <div className="mt-2 divide-y divide-blue-200/15">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqId === item.id;
              const panelId = `faq-panel-${item.id}`;
              const triggerId = `faq-trigger-${item.id}`;

              return (
                <div key={item.id} className="py-1">
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqId((prev) => (prev === item.id ? null : item.id))}
                    className="group flex w-full items-start justify-between gap-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] font-medium text-sky-300/90">
                        <span>{String(idx + 1).padStart(2, '0')}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.tag}</span>
                      </div>
                      <span className="mt-1 block font-display text-sm sm:text-base font-semibold text-slate-100 transition-colors group-hover:text-white">
                        {item.question}
                      </span>
                    </div>
                    <ChevronDown
                      aria-hidden="true"
                      className={`mt-1 h-4 w-4 shrink-0 text-sky-300 transition-transform duration-300 ${
                        isOpen ? 'rotate-180' : 'rotate-0'
                      }`}
                    />
                  </button>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="pb-4 text-xs sm:text-sm leading-relaxed text-slate-300">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-blue-200/15 pt-4">
            <span className="text-xs text-slate-300">
              Ready to scope your CRM, ERP, SaaS, AI Agent, or Commerce build?
            </span>
            <button
              type="button"
              onClick={onOpenConsultation}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <span>Request Consultation</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
