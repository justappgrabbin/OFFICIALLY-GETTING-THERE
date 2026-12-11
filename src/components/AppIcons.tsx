import React, { useState } from 'react';
import {
  Clock,
  Cpu,
  FolderInput,
  Globe,
  HardDrive,
  Lock,
  Moon,
  Radio,
  Settings,
  Sparkles,
  Sun,
  Terminal,
} from 'lucide-react';
import type { ResonanceAvailabilityState } from '../types/automind.ts';

export const WALLPAPER_URL = '/src/assets/images/automind_desktop_wallpaper_1797001792048.jpg';

const GENERATED_ICON_MAP: Record<string, { src: string; alt: string }> = {
  'resonance-network': {
    src: '/src/assets/images/icon_resonance_network_1797001792072.jpg',
    alt: 'Resonance Network icon',
  },
  bodygraph: {
    src: '/src/assets/images/icon_bodygraph_chart_1797001793563.jpg',
    alt: 'BodyGraph chart icon',
  },
  notebook: {
    src: '/src/assets/images/icon_science_notebook_1797001791579.jpg',
    alt: 'Science Notebook icon',
  },
  indiverse: {
    src: '/src/assets/images/icon_indiverse_spacetime_1797001793394.jpg',
    alt: 'Indiverse Semantic SpaceTime icon',
  },
};

export function AppIconArtwork({
  iconKey,
  size = 'md',
  availabilityState,
  showAvailabilityIndicator = false,
}: {
  iconKey: string;
  size?: 'sm' | 'md' | 'lg';
  availabilityState?: ResonanceAvailabilityState;
  showAvailabilityIndicator?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const generated = GENERATED_ICON_MAP[iconKey];

  const boxClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-16 h-16 rounded-2xl'
      : 'w-12 h-12 rounded-2xl';

  const iconSizeClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  const renderFallbackGlyph = () => {
    switch (iconKey) {
      case 'terminal':
        return <Terminal className={`${iconSizeClass} text-[#34D399]`} />;
      case 'youniverse-browser':
        return <Globe className={`${iconSizeClass} text-[#E0AAFF]`} />;
      case 'availability':
        return <Clock className={`${iconSizeClass} text-[#34D399]`} />;
      case 'ingestor':
        return <FolderInput className={`${iconSizeClass} text-[#D8B4FE]`} />;
      case 'assembler':
        return <Cpu className={`${iconSizeClass} text-[#C88FB8]`} />;
      case 'drive-vault':
        return <HardDrive className={`${iconSizeClass} text-[#E0AAFF]`} />;
      case 'settings':
        return <Settings className={`${iconSizeClass} text-[#D6C5EC]`} />;
      case 'lunar-chamber':
        return <Moon className={`${iconSizeClass} text-[#E0AAFF]`} />;
      case 'harmonic-studio':
        return <Radio className={`${iconSizeClass} text-[#C88FB8]`} />;
      case 'solar-composer':
        return <Sun className={`${iconSizeClass} text-[#E8B89A]`} />;
      case 'phase-lock-lab':
        return <Lock className={`${iconSizeClass} text-[#A28AB8]`} />;
      default:
        return <Sparkles className={`${iconSizeClass} text-[#C084FC]`} />;
    }
  };

  const ringClass =
    showAvailabilityIndicator && availabilityState === 'available-now'
      ? 'ring-2 ring-[#34D399]/80 shadow-[0_0_16px_rgba(52,211,153,0.22)]'
      : showAvailabilityIndicator && availabilityState === 'waiting-resonance'
      ? 'ring-1 ring-[#D8A373]/70'
      : showAvailabilityIndicator && availabilityState === 'unresolved-eligibility'
      ? 'ring-1 ring-[#7B6596]/60 opacity-85'
      : 'ring-1 ring-[#3D2C5C]';

  return (
    <div
      className={`relative ${boxClass} ${ringClass} overflow-hidden bg-gradient-to-br from-[#231738] via-[#150E24] to-[#0C0814] flex items-center justify-center shrink-0 transition-transform duration-150`}
    >
      {generated && !imgFailed ? (
        <img
          src={generated.src}
          alt={generated.alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        renderFallbackGlyph()
      )}

      {showAvailabilityIndicator && availabilityState && (
        <span
          aria-label={`Availability: ${availabilityState}`}
          className={`absolute bottom-1 right-1 w-3 h-3 rounded-full border-2 border-[#120E1C] ${
            availabilityState === 'available-now'
              ? 'bg-[#34D399]'
              : availabilityState === 'waiting-resonance'
              ? 'bg-[#D8A373]'
              : availabilityState === 'missing-configuration'
              ? 'bg-[#C084FC]'
              : 'bg-[#7A668F]'
          }`}
        />
      )}
    </div>
  );
}
