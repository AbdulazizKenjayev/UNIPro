import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Focus,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { ActiveSectionId } from '../seo/structuredData';
import {
  SECTION_TARGETS,
  type FinishPreset,
  type SequencePhase,
} from '../three/uniproBlueprint';

interface ControlDockProps {
  activeSection: ActiveSectionId;
  finishPreset: FinishPreset;
  bloomEnabled: boolean;
  soundEnabled: boolean;
  orbitEnabled: boolean;
  isPaused: boolean;
  isCollapsed: boolean;
  visible: boolean;
  onToggleCollapse: () => void;
  onSelectPhase: (phase: SequencePhase) => void;
  onSelectFaq: () => void;
  onSelectFinish: (preset: FinishPreset) => void;
  onToggleBloom: () => void;
  onToggleSound: () => void;
  onToggleOrbit: () => void;
  onResetCamera: () => void;
  onTogglePause: () => void;
  onReplayIntro: () => void;
}

const FINISH_OPTIONS: ReadonlyArray<{ id: FinishPreset; label: string }> = [
  { id: 'metallic', label: 'White Metal' },
  { id: 'sapphire', label: 'Sapphire' },
  { id: 'blueprint', label: 'Schematic' },
];

export function ControlDock({
  activeSection,
  finishPreset,
  bloomEnabled,
  soundEnabled,
  orbitEnabled,
  isPaused,
  isCollapsed,
  visible,
  onToggleCollapse,
  onSelectPhase,
  onSelectFaq,
  onSelectFinish,
  onToggleBloom,
  onToggleSound,
  onToggleOrbit,
  onResetCamera,
  onTogglePause,
  onReplayIntro,
}: ControlDockProps) {
  const [studioOpen, setStudioOpen] = useState<boolean>(false);

  return (
    <div
      aria-hidden={!visible}
      data-ui-interactive="true"
      className={`fixed bottom-3 left-1/2 z-30 w-[min(960px,96vw)] -translate-x-1/2 transition-all duration-500 ease-out ${
        !visible
          ? 'translate-y-8 opacity-0 pointer-events-none'
          : isCollapsed
            ? 'translate-y-[calc(100%-30px)] opacity-100'
            : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Show Controls' : 'Hide Controls'}
          className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-blue-200/20 bg-[#06183b]/95 px-3 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          {isCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Expandable 3D Studio Drawer */}
      {studioOpen && !isCollapsed && (
        <div
          id="unipro-3d-studio-drawer"
          className="mb-1.5 rounded-xl border border-sky-300/25 bg-[#051432]/95 px-3 py-2 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={isPaused ? 'Resume animation' : 'Pause animation'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/15 bg-[#0a214f] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-blue-900 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
              >
                {isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleBloom}
                aria-pressed={bloomEnabled}
                aria-label="Toggle circuit bloom effect"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  bloomEnabled
                    ? 'border-sky-400/60 bg-sky-500/20 text-white'
                    : 'border-blue-200/15 bg-[#0a214f] text-slate-300 hover:bg-blue-900 hover:text-white'
                }`}
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bloom</span>
              </button>

              <button
                type="button"
                onClick={onToggleOrbit}
                aria-pressed={orbitEnabled}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                  orbitEnabled
                    ? 'border-sky-400/60 bg-sky-500/20 text-white'
                    : 'border-blue-200/15 bg-[#0a214f] text-slate-200 hover:bg-blue-900 hover:text-white'
                }`}
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{orbitEnabled ? 'Exit 3D Orbit' : 'Inspect 3D'}</span>
              </button>

              <button
                type="button"
                onClick={onResetCamera}
                aria-label="Reset Camera"
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/15 bg-[#0a214f] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-blue-900 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
              >
                <Focus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Camera</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#041029] p-1" role="group" aria-label="Material finish">
              {FINISH_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectFinish(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    finishPreset === opt.id
                      ? 'border border-sky-400/40 bg-sky-500/25 text-sky-200'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Primary Standard Navigation + Essentials Bar */}
      <div className="rounded-xl border border-blue-200/20 bg-[#06183b]/95 px-2.5 py-1.5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex min-w-0 items-center gap-1 overflow-x-auto rounded-lg bg-[#041029] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Sequence stages"
          >
            {SECTION_TARGETS.map((target) => {
              const selected =
                activeSection === target.id ||
                (target.id === 'hero' && (activeSection === 'opening' || activeSection === 'formation'));
              return (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => onSelectPhase(target.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    selected
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-blue-950/70 hover:text-white'
                  }`}
                >
                  {target.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onSelectFaq}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                activeSection === 'faq'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-blue-950/70 hover:text-white'
              }`}
            >
              FAQ
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onReplayIntro}
              aria-label="Replay intro sequence"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/15 bg-[#0a214f] px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-blue-900 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Replay</span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? 'Mute lion roar sound' : 'Enable lion roar sound'}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                soundEnabled
                  ? 'border-amber-400/60 bg-amber-500/20 text-white'
                  : 'border-blue-200/15 bg-[#0a214f] text-slate-300 hover:bg-blue-900 hover:text-white'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Sound</span>
            </button>

            <button
              type="button"
              onClick={() => setStudioOpen((v) => !v)}
              aria-expanded={studioOpen}
              aria-controls="unipro-3d-studio-drawer"
              aria-label="Toggle 3D Studio controls"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                studioOpen || orbitEnabled || isPaused || !bloomEnabled
                  ? 'border-sky-400/60 bg-sky-500/20 text-white'
                  : 'border-blue-200/15 bg-[#0a214f] text-slate-200 hover:bg-blue-900 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>3D Studio</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
