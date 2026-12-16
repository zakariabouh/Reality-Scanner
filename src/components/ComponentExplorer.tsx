import { AlertTriangle, CheckCircle2, Crosshair, MessageSquare, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import type { ScannedComponent } from '../types/scanner';

interface ComponentExplorerProps {
  imageUrl: string;
  objectName: string;
  components: ScannedComponent[];
  onAskAboutComponent: (component: ScannedComponent) => void;
}

export function ComponentExplorer({
  imageUrl,
  objectName,
  components,
  onAskAboutComponent,
}: ComponentExplorerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    components[0]?.id ?? null,
  );

  const selected = components.find((c) => c.id === selectedId) ?? null;
  const localizedComponents = components.filter((c) => c.approximatePosition !== null);

  if (components.length === 0) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-8 text-center space-y-2">
        <Crosshair className="h-6 w-6 text-slate-500 mx-auto" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-200">
          No distinct sub-components were isolated
        </p>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Try capturing a closer or better-lit view if you want individual parts localized and mapped.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Image Stage with Normalized Markers */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              {localizedComponents.length > 0
                ? 'Tap any marker on the photo to inspect that component'
                : 'Select a component below to inspect its function'}
            </span>
            <span className="font-mono tabular-nums text-slate-400">
              {localizedComponents.length}/{components.length} localized
            </span>
          </div>

          <div
            data-testid="component-map-stage"
            className="relative overflow-hidden rounded-xl border border-white/10 bg-black"
          >
            <img
              src={imageUrl}
              alt={`${objectName} component map`}
              referrerPolicy="no-referrer"
              className="block w-full h-auto max-h-[520px] object-contain mx-auto select-none"
            />

            {localizedComponents.map((comp, idx) => {
              const pos = comp.approximatePosition!;
              const isSelected = comp.id === selectedId;
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => setSelectedId(comp.id)}
                  aria-label={`Inspect component ${comp.name}`}
                  aria-pressed={isSelected}
                  style={{
                    left: `${(pos.x * 100).toFixed(2)}%`,
                    top: `${(pos.y * 100).toFixed(2)}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-lg transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                    isSelected
                      ? 'z-20 scale-110 border-cyan-300 bg-cyan-500 text-slate-950'
                      : 'z-10 border-white/30 bg-[#090C12]/85 text-white hover:scale-105 hover:border-cyan-400'
                  }`}
                >
                  <span className="font-mono tabular-nums">{idx + 1}</span>
                  <span className="hidden sm:inline max-w-[120px] truncate">{comp.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Component Detail Panel */}
        <div className="lg:col-span-5">
          {selected ? (
            <div
              data-testid="component-detail-panel"
              className="rounded-xl border border-white/10 bg-[#111622] p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-cyan-300 font-mono tabular-nums">
                    Confidence {(selected.identificationConfidence * 100).toFixed(0)}%
                    {selected.approximatePosition ? ' · Position Verified' : ' · List Only'}
                  </div>
                  <h3 className="mt-1 text-lg font-semibold text-white">{selected.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close component details"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">{selected.description}</p>

              <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                <div>
                  <h4 className="text-xs font-semibold text-slate-400">
                    Primary Function
                  </h4>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">{selected.function}</p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-400">
                    How It Works
                  </h4>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">{selected.howItWorks}</p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-400">
                    Why It Matters
                  </h4>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">{selected.importance}</p>
                </div>
              </div>

              {selected.commonProblems.length > 0 && (
                <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Common Problems</span>
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                    {selected.commonProblems.map((prob, i) => (
                      <li key={i}>{prob}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.maintenanceTips.length > 0 && (
                <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Maintenance & Care</span>
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                    {selected.maintenanceTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={() => onAskAboutComponent(selected)}
                className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-cyan-500/15 border border-cyan-400/30 px-4 py-2.5 text-sm font-semibold text-cyan-300 hover:bg-cyan-500/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>Ask AI about {selected.name}</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 text-center space-y-2">
              <CheckCircle2 className="h-6 w-6 text-cyan-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-white">Select a component</p>
              <p className="text-xs text-slate-400">
                Click any numbered marker on the photo or choose an item from the accessible list below.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Accessible Component List Below Image */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-white">
          All Identified Components ({components.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {components.map((comp, idx) => {
            const isSelected = comp.id === selectedId;
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => setSelectedId(comp.id)}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors min-h-[64px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isSelected
                    ? 'border-cyan-400/60 bg-cyan-500/10'
                    : 'border-white/[0.08] bg-[#111622] hover:border-white/20'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold tabular-nums ${
                    isSelected
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-white/[0.06] text-slate-300'
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{comp.name}</div>
                  <div className="text-xs text-slate-400 line-clamp-1 mt-0.5">{comp.function}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
