import type { ActiveSectionId } from '../seo/structuredData';

interface TopBarProps {
  activeSection: ActiveSectionId;
  visible: boolean;
  onNavigateSection: (sectionId: string) => void;
  onOpenConsultation: () => void;
}

const NAV_ITEMS: ReadonlyArray<{ id: string; label: string; sections: ActiveSectionId[] }> = [
  { id: 'hero', label: 'Overview', sections: ['opening', 'formation', 'hero'] },
  { id: 'education', label: 'Systems & AI', sections: ['education'] },
  { id: 'technology', label: 'Commerce & Ads', sections: ['technology'] },
  { id: 'consulting', label: 'Partners & Team', sections: ['consulting'] },
  { id: 'identity', label: 'Solutions', sections: ['final'] },
  { id: 'faq', label: 'FAQ', sections: ['faq'] },
];

export function TopBar({ activeSection, visible, onNavigateSection, onOpenConsultation }: TopBarProps) {
  return (
    <header
      aria-hidden={!visible}
      className={`fixed top-0 left-0 right-0 z-30 border-b border-blue-200/15 bg-[#030712]/90 backdrop-blur-md transition-all duration-500 ease-out ${
        visible ? 'translate-y-0 opacity-100 pointer-events-auto' : '-translate-y-4 opacity-0 pointer-events-none'
      }`}
    >
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-8 px-6 py-3.5">
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection('hero');
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
        >
          UniPro
        </a>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          {NAV_ITEMS.map((item) => {
            const isActive = item.sections.includes(activeSection);
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection(item.id);
                }}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 ${
                  isActive
                    ? 'text-white border-b border-sky-400'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenConsultation}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            Request Consultation
          </button>
        </div>
      </div>
    </header>
  );
}
