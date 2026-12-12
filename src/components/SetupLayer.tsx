import React from 'react';
import { Cpu, FolderInput, X } from 'lucide-react';
import { AssemblerStudioApp } from './AssemblerStudioApp.tsx';
import { FileIngestorApp } from './NativeRuntimeApps.tsx';

/** Apps that make the computer smart live outside the interfaces, in Setup. */
export const SETUP_APP_IDS = new Set(['app-assembler', 'app-auto-assembler', 'app-ingestor', 'app-file-ingestor']);

export type SetupTab = 'assembler' | 'ingestor';

export function setupTabForApp(appId: string): SetupTab {
  return appId === 'app-ingestor' || appId === 'app-file-ingestor' ? 'ingestor' : 'assembler';
}

interface SetupLayerProps {
  tab: SetupTab;
  onChangeTab: (tab: SetupTab) => void;
  onClose: () => void;
  onOverviewChanged: () => void;
}

/**
 * Setup sits outside OS / Notebook / BodyGraph / Gaming: the Autoassembler studio and the Ingestor
 * that feed and build the computer. Closing it returns to whichever interface was active.
 */
export function SetupLayer({ tab, onChangeTab, onClose, onOverviewChanged }: SetupLayerProps) {
  const tabs: Array<{ id: SetupTab; label: string; icon: typeof Cpu }> = [
    { id: 'assembler', label: 'Assembler', icon: Cpu },
    { id: 'ingestor', label: 'Ingestor', icon: FolderInput },
  ];
  return (
    <div className="fixed inset-0 z-[80] bg-[#09070F] text-[#F4EEFA] flex flex-col">
      <header className="shrink-0 h-12 px-3 flex items-center justify-between gap-2 bg-[#100A1B] border-b border-[#2F2149]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="hidden sm:inline text-sm font-semibold mr-2">AutoMind Setup</span>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold ${
                tab === id ? 'bg-[#2E1E52] border border-[#8E5AE0] text-white' : 'text-[#B8A4CF] border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close setup and enter interface"
          className="min-h-[38px] shrink-0 inline-flex items-center gap-1.5 px-3 rounded-xl bg-[#24173D] border border-[#543988] text-xs font-semibold"
        >
          <X className="w-4 h-4" />
          <span className="hidden sm:inline">Enter interface</span>
        </button>
      </header>
      <div className="flex-1 min-h-0">
        {tab === 'assembler' ? (
          <AssemblerStudioApp />
        ) : (
          <div className="h-full overflow-auto">
            <FileIngestorApp onOverviewChanged={onOverviewChanged} />
          </div>
        )}
      </div>
    </div>
  );
}
