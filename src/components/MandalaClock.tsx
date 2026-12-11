import React, { useEffect, useRef, useState } from 'react';
import { Clock, Compass, Moon, Sun, X } from 'lucide-react';
import type { PositionalClockSnapshot, ZodiacSystemKey } from '../types/automind.ts';

const ZODIAC_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

function degToRad(deg: number): number {
  return ((deg - 90) * Math.PI) / 180;
}

function polarPoint(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = degToRad(deg);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export function MandalaClockWidget({
  clock,
  clockStyle = 'mandala',
  defaultZodiac = 'tropical',
  onOpenSettings,
}: {
  clock: PositionalClockSnapshot | null;
  clockStyle?: 'mandala' | 'compact';
  defaultZodiac?: ZodiacSystemKey;
  onOpenSettings?: () => void;
}) {
  const [now, setNow] = useState(() => new Date());
  const [open, setOpen] = useState(false);
  const [activeZodiac, setActiveZodiac] = useState<ZodiacSystemKey>(defaultZodiac);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveZodiac(defaultZodiac);
  }, [defaultZodiac]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const secondsStr = now.toLocaleTimeString([], { second: '2-digit' }).padStart(2, '0');
  const dateStr = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  const sun = clock?.sun ?? null;
  const earth = clock?.earth ?? null;
  const moon = clock?.moon ?? null;
  const northNode = clock?.northNode ?? null;

  const sunLon = sun?.longitude ?? ((now.getMinutes() * 6 + now.getSeconds() * 0.1) % 360);
  const earthLon = earth?.longitude ?? (sunLon + 180) % 360;
  const moonLon = moon?.longitude ?? ((now.getHours() * 15) % 360);

  const selectedZodiacReadout = clock?.zodiacSummary?.[activeZodiac] ?? null;

  const sunPt = polarPoint(92, 92, 62, sunLon);
  const earthPt = polarPoint(92, 92, 62, earthLon);
  const moonPt = polarPoint(92, 92, 46, moonLon);

  return (
    <div className="relative" ref={popoverRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Positional Mandala Clock"
        className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#1A132B]/90 hover:bg-[#241A3B] border border-[#342652] text-[#F1E8FF] transition-colors"
      >
        {clockStyle === 'mandala' ? (
          <svg viewBox="0 0 28 28" className="w-5 h-5 shrink-0" aria-hidden="true">
            <circle cx="14" cy="14" r="11.5" fill="none" stroke="#533D7C" strokeWidth="1.2" />
            <circle cx="14" cy="14" r="7.5" fill="none" stroke="#362854" strokeWidth="1" />
            {(() => {
              const pSun = polarPoint(14, 14, 9.5, sunLon);
              const pMoon = polarPoint(14, 14, 6.2, moonLon);
              return (
                <>
                  <line x1="14" y1="14" x2={pSun.x} y2={pSun.y} stroke="#E8B89A" strokeWidth="1.2" />
                  <circle cx={pSun.x} cy={pSun.y} r="2.2" fill="#E8B89A" />
                  <circle cx={pMoon.x} cy={pMoon.y} r="1.7" fill="#C084FC" />
                </>
              );
            })()}
          </svg>
        ) : (
          <Clock className="w-3.5 h-3.5 text-[#C084FC]" />
        )}

        <div className="flex items-center gap-1.5 text-xs">
          {sun && (
            <span className="hidden sm:inline font-mono text-[11px] text-[#E0AAFF]">
              ☉ G{sun.gate}.{sun.line}
            </span>
          )}
          <span className="font-medium tabular-nums">{timeStr}</span>
          <span className="hidden md:inline text-[11px] text-[#A28AB8]">{dateStr}</span>
        </div>
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[348px] max-w-[92vw] rounded-2xl border border-[#38295A] bg-[#140E22]/96 backdrop-blur-2xl shadow-[0_24px_60px_rgba(6,3,14,0.85)] p-4 text-[#F3ECFF]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-xs font-semibold text-[#E0AAFF] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                Positional Mandala Clock
              </div>
              <div className="text-[11px] text-[#9E87B8]">
                {dateStr} · {timeStr}:{secondsStr} · Strict 5-Base
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-6 h-6 rounded-lg hover:bg-[#261B3E] flex items-center justify-center text-[#A992C2]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 64-Gate & 12-Zodiac Mandala Wheel */}
          <div className="flex items-center justify-center py-1">
            <svg viewBox="0 0 184 184" className="w-44 h-44">
              <defs>
                <radialGradient id="mandalaCore" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#3B2366" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="#120C1F" stopOpacity="0.95" />
                </radialGradient>
              </defs>
              <circle cx="92" cy="92" r="86" fill="url(#mandalaCore)" stroke="#3E2D62" strokeWidth="1.2" />
              <circle cx="92" cy="92" r="68" fill="none" stroke="#31234E" strokeWidth="1" />
              <circle cx="92" cy="92" r="52" fill="none" stroke="#281C40" strokeWidth="1" />
              <circle cx="92" cy="92" r="30" fill="#181029" stroke="#4D3778" strokeWidth="1" />

              {/* 64-Gate tick ring */}
              {Array.from({ length: 64 }).map((_, idx) => {
                const angle = idx * (360 / 64);
                const p1 = polarPoint(92, 92, 68, angle);
                const p2 = polarPoint(92, 92, idx % 8 === 0 ? 61 : 64.5, angle);
                return (
                  <line
                    key={idx}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={idx % 8 === 0 ? '#9F74D8' : '#3C2C5C'}
                    strokeWidth={idx % 8 === 0 ? 1.2 : 0.7}
                  />
                );
              })}

              {/* 12 Zodiac glyphs */}
              {ZODIAC_GLYPHS.map((glyph, idx) => {
                const pt = polarPoint(92, 92, 77, idx * 30 + 15);
                return (
                  <text
                    key={glyph}
                    x={pt.x}
                    y={pt.y + 3.5}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#B79FD4"
                  >
                    {glyph}
                  </text>
                );
              })}

              {/* Sun-Earth polarity axis */}
              <line
                x1={earthPt.x}
                y1={earthPt.y}
                x2={sunPt.x}
                y2={sunPt.y}
                stroke="#C88FB8"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.7"
              />

              {/* Live planet hands */}
              <line x1="92" y1="92" x2={sunPt.x} y2={sunPt.y} stroke="#E8B89A" strokeWidth="1.8" />
              <line x1="92" y1="92" x2={moonPt.x} y2={moonPt.y} stroke="#C084FC" strokeWidth="1.4" />
              <circle cx={sunPt.x} cy={sunPt.y} r="5.5" fill="#E8B89A" stroke="#181029" strokeWidth="1.5" />
              <circle cx={earthPt.x} cy={earthPt.y} r="4.5" fill="#34D399" stroke="#181029" strokeWidth="1.5" />
              <circle cx={moonPt.x} cy={moonPt.y} r="4" fill="#C084FC" stroke="#181029" strokeWidth="1.5" />

              {/* Center readout */}
              <text x="92" y="88" textAnchor="middle" fontSize="11" fontWeight="600" fill="#F5EEFF">
                {sun ? `G${sun.gate}.${sun.line}` : timeStr}
              </text>
              <text x="92" y="101" textAnchor="middle" fontSize="7.5" fill="#A992C2">
                {sun ? `C${sun.color}·T${sun.tone}·B${sun.base}` : '5-Base'}
              </text>
            </svg>
          </div>

          {/* 4-Zodiac Selector */}
          <div className="grid grid-cols-4 gap-1 mt-2 mb-3">
            {(['tropical', 'sidereal', 'draconic', 'heliocentric'] as ZodiacSystemKey[]).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setActiveZodiac(z)}
                className={`px-1.5 py-1 rounded-lg text-[10px] capitalize border transition-colors ${
                  activeZodiac === z
                    ? 'bg-[#2C1E4B] border-[#C084FC]/70 text-[#F3ECFF]'
                    : 'bg-[#191229] border-[#2C2046] text-[#9E87B8] hover:text-[#DFCFFB]'
                }`}
              >
                {z === 'heliocentric' ? 'Helio' : z}
              </button>
            ))}
          </div>

          {selectedZodiacReadout && (
            <div className="rounded-xl bg-[#1A132B] border border-[#2F224B] px-3 py-2 mb-3 flex items-center justify-between text-xs">
              <span className="text-[#B79FD4] capitalize">
                {activeZodiac === 'heliocentric' ? 'Heliocentric Earth' : `${activeZodiac} Sun`}
              </span>
              <span className="font-mono text-[#E0AAFF]">
                {selectedZodiacReadout.sign} {selectedZodiacReadout.degree.toFixed(1)}°
              </span>
            </div>
          )}

          {/* Live 5-Base Planetary Coordinates */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-xl bg-[#191229] border border-[#2C2046] p-2">
              <div className="flex items-center gap-1 text-[#E8B89A] font-medium">
                <Sun className="w-3 h-3" /> Sun
              </div>
              <div className="font-mono text-[#F3ECFF] mt-0.5">
                {sun ? `G${sun.gate}.${sun.line} · C${sun.color} T${sun.tone} B${sun.base}` : '—'}
              </div>
              <div className="text-[10px] text-[#9E87B8] truncate">{sun?.keyword ?? ''}</div>
            </div>
            <div className="rounded-xl bg-[#191229] border border-[#2C2046] p-2">
              <div className="flex items-center gap-1 text-[#C084FC] font-medium">
                <Moon className="w-3 h-3" /> Moon
              </div>
              <div className="font-mono text-[#F3ECFF] mt-0.5">
                {moon ? `G${moon.gate}.${moon.line} · C${moon.color} T${moon.tone} B${moon.base}` : '—'}
              </div>
              <div className="text-[10px] text-[#9E87B8] truncate">{moon?.keyword ?? ''}</div>
            </div>
            <div className="rounded-xl bg-[#191229] border border-[#2C2046] p-2">
              <div className="text-[#34D399] font-medium">⊕ Earth</div>
              <div className="font-mono text-[#F3ECFF] mt-0.5">
                {earth ? `G${earth.gate}.${earth.line} · B${earth.base}` : '—'}
              </div>
              <div className="text-[10px] text-[#9E87B8] truncate">{earth?.keyword ?? ''}</div>
            </div>
            <div className="rounded-xl bg-[#191229] border border-[#2C2046] p-2">
              <div className="text-[#C88FB8] font-medium">☊ North Node</div>
              <div className="font-mono text-[#F3ECFF] mt-0.5">
                {northNode ? `G${northNode.gate}.${northNode.line} · B${northNode.base}` : '—'}
              </div>
              <div className="text-[10px] text-[#9E87B8] truncate">{northNode?.keyword ?? ''}</div>
            </div>
          </div>

          {onOpenSettings && (
            <div className="mt-3 pt-2.5 border-t border-[#2A1F43] flex items-center justify-between text-[11px] text-[#9E87B8]">
              <span>Lahiri Ayanamsa {clock?.ayanamsa ?? 24.2}°</span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenSettings();
                }}
                className="text-[#D8B4FE] hover:underline"
              >
                Clock & Zodiac Settings
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
