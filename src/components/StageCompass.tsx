import type { RefObject } from 'react';
import { getPhaseAccentTheme, SECTION_TARGETS, type SequencePhase } from '../three/uniproBlueprint';

interface StageCompassProps {
  activePhase: SequencePhase;
  visible: boolean;
  progressArcRef: RefObject<SVGCircleElement | null>;
  onSelectPhase: (phase: SequencePhase) => void;
}

const COMPASS_RADIUS = 14;
const COMPASS_CIRCUMFERENCE = 2 * Math.PI * COMPASS_RADIUS;

export function StageCompass({
  activePhase,
  visible,
  progressArcRef,
  onSelectPhase,
}: StageCompassProps) {
  const activeIdx = Math.max(
    0,
    SECTION_TARGETS.findIndex(
      (item) => item.id === activePhase || (activePhase === 'opening' && item.id === 'hero'),
    ),
  );
  const theme = getPhaseAccentTheme(activePhase);
  const dotClass =
    theme.token === 'amber'
      ? 'bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.85)]'
      : theme.token === 'emerald'
        ? 'bg-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.85)]'
        : 'bg-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.85)]';

  return (
    <aside
      aria-label="Scroll sequence stage compass"
      aria-hidden={!visible}
      data-ui-interactive="true"
      className={`fixed right-3 top-1/2 z-20 hidden -translate-y-1/2 md:flex flex-col items-center gap-3 rounded-2xl border border-blue-300/20 bg-[#030a1a]/90 px-2 py-3 shadow-2xl transition-all duration-500 ease-out ${
        visible ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none translate-x-6 opacity-0'
      }`}
    >
      {/* Orbital Circular Scroll Telemetry Dial */}
      <div className="relative flex h-9 w-9 items-center justify-center">
        <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r={COMPASS_RADIUS}
            fill="none"
            stroke="rgba(56, 189, 248, 0.16)"
            strokeWidth="2"
          />
          <circle
            ref={progressArcRef}
            cx="18"
            cy="18"
            r={COMPASS_RADIUS}
            fill="none"
            stroke={theme.strokeHex}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={COMPASS_CIRCUMFERENCE.toFixed(2)}
            strokeDashoffset={COMPASS_CIRCUMFERENCE.toFixed(2)}
            className="transition-[stroke] duration-500"
          />
        </svg>
        <span className="font-mono-tabular absolute text-[10px] font-semibold text-slate-100">
          {String(activeIdx + 1).padStart(2, '0')}
        </span>
      </div>

      {/* Interactive Stage Waypoint Nodes */}
      <nav aria-label="Chapter waypoints" className="flex flex-col items-center gap-2.5">
        {SECTION_TARGETS.map((item, idx) => {
          const isCurrent = idx === activeIdx;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPhase(item.id)}
              aria-label={`Jump to ${item.label}`}
              aria-current={isCurrent ? 'step' : undefined}
              className="group relative flex h-5 w-5 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <span
                className={`block rounded-full transition-all duration-300 ${
                  isCurrent
                    ? `h-2.5 w-2.5 ${dotClass}`
                    : 'h-1.5 w-1.5 bg-slate-500/70 group-hover:h-2 group-hover:w-2 group-hover:bg-sky-200'
                }`}
              />
              <span className="pointer-events-none absolute right-full mr-2.5 whitespace-nowrap rounded-md border border-blue-200/20 bg-[#051026]/95 px-2 py-0.5 text-[11px] font-medium text-slate-100 opacity-0 shadow-lg transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                <span className="font-mono-tabular mr-1.5 text-sky-300">
                  0{idx + 1}
                </span>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
