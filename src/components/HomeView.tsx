import {
  ArrowRight,
  Camera,
  ChevronRight,
  Cpu,
  Car,
  Leaf,
  CircuitBoard,
  Cog,
  Building2,
  Package,
  Utensils,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useState } from 'react';
import {
  DID_YOU_KNOW_FACTS,
  EXPLORE_CATEGORIES,
  HERO_BACKDROP_URL,
} from '../data/demoScans';
import type { ScanCategory, ScanRecord } from '../types/scanner';

interface HomeViewProps {
  userName?: string | null;
  userPhotoUrl?: string | null;
  recentScans: ScanRecord[];
  onStartScan: () => void;
  onOpenScan: (scan: ScanRecord) => void;
  onExploreTopic: (query: string) => void;
  onOpenHistory: () => void;
  onOpenProfile: () => void;
}

const CATEGORY_ICONS: Partial<Record<ScanCategory, typeof Cpu>> = {
  Technology: Cpu,
  Automotive: Car,
  Nature: Leaf,
  Electronics: CircuitBoard,
  Machinery: Cog,
  Architecture: Building2,
  'Everyday Objects': Package,
  'Food & Nutrition': Utensils,
};

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomeView({
  userName,
  userPhotoUrl,
  recentScans,
  onStartScan,
  onOpenScan,
  onExploreTopic,
  onOpenHistory,
  onOpenProfile,
}: HomeViewProps) {
  const [factIndex, setFactIndex] = useState(0);
  const currentFact = DID_YOU_KNOW_FACTS[factIndex % DID_YOU_KNOW_FACTS.length];
  const visibleRecent = recentScans.slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-10">
      {/* Greeting & Profile Strip */}
      <section className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400">
            {getTimeGreeting()} · Point. Discover. Understand.
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            {userName ? `Welcome back, ${userName.split(' ')[0]}` : 'Visual Intelligence Studio'}
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Open profile and preferences"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#121826] text-sm font-semibold text-cyan-300 transition-colors hover:border-cyan-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 overflow-hidden shrink-0"
        >
          {userPhotoUrl ? (
            <img
              src={userPhotoUrl}
              alt="Profile avatar"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{(userName?.[0] || 'R').toUpperCase()}</span>
          )}
        </button>
      </section>

      {/* Hero Camera Scanning Card */}
      <section
        aria-label="Scanner launch"
        className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#111622]"
      >
        <img
          src={HERO_BACKDROP_URL}
          alt="Optical camera lens and precision watch mechanism"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#090C12] via-[#090C12]/85 to-[#090C12]/40"
        />
        <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-2xl space-y-5">
          <p className="text-xs font-medium tracking-wide text-cyan-300">
            Multimodal Object Recognition
          </p>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white [text-wrap:balance]">
            Discover the world around you.
          </h2>
          <p className="text-base text-slate-300 leading-relaxed max-w-xl">
            Point your camera at anything. AI will explain how it works, map visible components, inspect surface condition, and answer your questions.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartScan}
              className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Start Scanning</span>
            </button>
            <button
              type="button"
              onClick={onStartScan}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-medium text-slate-100 backdrop-blur-sm transition-colors hover:bg-white/[0.12] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Upload className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
              <span>Upload Photo</span>
            </button>
          </div>
        </div>
      </section>

      {/* Explore Possibilities */}
      <section aria-labelledby="explore-heading" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="explore-heading" className="text-lg font-semibold text-white">
              Explore Possibilities
            </h2>
            <p className="text-sm text-slate-400">
              Scan across any discipline automatically — tap a category to explore guides.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {EXPLORE_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.name] || Cpu;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => onExploreTopic(cat.exampleQuery)}
                className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111622] p-4 text-left transition-colors hover:border-cyan-400/40 hover:bg-[#151C2C] min-h-[96px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                  <ChevronRight
                    className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-cyan-300"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-3">
                  <div className="text-sm font-semibold text-slate-100">{cat.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">{cat.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Discoveries */}
      <section aria-labelledby="recent-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="recent-heading" className="text-lg font-semibold text-white">
              Recent Discoveries
            </h2>
            <p className="text-sm text-slate-400">
              Reopen past analyses, component maps, and condition reports.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
          >
            <span>View all</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleRecent.map((scan) => (
            <button
              key={scan.id}
              type="button"
              onClick={() => onOpenScan(scan)}
              className="group overflow-hidden rounded-xl border border-white/[0.08] bg-[#111622] text-left transition-colors hover:border-cyan-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                <img
                  src={scan.imageDataUrl}
                  alt={scan.objectName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#111622] to-transparent"
                />
              </div>
              <div className="p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <span>{scan.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{scan.isDemo ? 'Demo Sample' : 'Saved Scan'}</span>
                </div>
                <h3 className="text-sm font-semibold text-white truncate">
                  {scan.objectName}
                </h3>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  {scan.analysis.visibleComponents.length} components mapped
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Did You Know? */}
      <section
        aria-labelledby="dyk-heading"
        className="rounded-xl border border-white/[0.08] bg-[#111622] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
            <span id="dyk-heading">Did You Know?</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">{currentFact.category}</span>
          </div>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            {currentFact.fact}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onExploreTopic(currentFact.query)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-cyan-300 hover:bg-white/[0.08] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <span>Explore topic</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setFactIndex((i) => i + 1)}
            aria-label="Show next educational fact"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
