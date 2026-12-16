import { Camera, Clock, Heart, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ScanRecord } from '../types/scanner';
import { filterScanHistory } from '../utils/scannerLogic';

interface HistoryViewProps {
  scans: ScanRecord[];
  onOpenScan: (scan: ScanRecord) => void;
  onToggleFavorite: (scanId: string) => void;
  onDeleteScan: (scanId: string) => void;
  onStartScan: () => void;
}

const HISTORY_CATEGORIES = [
  'All',
  'Technology',
  'Automotive',
  'Nature',
  'Electronics',
  'Machinery',
  'Architecture',
  'Everyday Objects',
  'Food & Nutrition',
];

export function HistoryView({
  scans,
  onOpenScan,
  onToggleFavorite,
  onDeleteScan,
  onStartScan,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const filtered = useMemo(
    () => filterScanHistory(scans, searchQuery, selectedCategory, favoritesOnly),
    [scans, searchQuery, selectedCategory, favoritesOnly],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Scan History
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Search past scans, revisit Ask AI conversations, and manage saved discoveries.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-400">
          {filtered.length} of {scans.length} items shown
        </div>
      </div>

      {/* Search & Favorites Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by object name, component, or description..."
            aria-label="Search scan history"
            className="w-full min-h-[44px] rounded-xl border border-white/10 bg-[#111622] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setFavoritesOnly((prev) => !prev)}
          aria-pressed={favoritesOnly}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            favoritesOnly
              ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
              : 'border-white/10 bg-[#111622] text-slate-300 hover:text-white'
          }`}
        >
          <Heart
            className={`h-4 w-4 ${favoritesOnly ? 'fill-rose-400 text-rose-400' : ''}`}
            aria-hidden="true"
          />
          <span>Favorites Only</span>
        </button>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {HISTORY_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === cat
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'border border-white/[0.08] bg-[#111622] text-slate-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Empty State vs Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#111622] p-10 text-center space-y-4">
          <Clock className="h-8 w-8 text-slate-500 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">No matching scans found</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {scans.length === 0
                ? 'Start scanning real-world objects to build your personal visual intelligence library.'
                : 'Adjust your search query, category filter, or favorites toggle.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onStartScan}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Start Scanning</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((scan) => (
            <article
              key={scan.id}
              className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#111622]"
            >
              <button
                type="button"
                onClick={() => onOpenScan(scan)}
                className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-black">
                  <img
                    src={scan.imageDataUrl}
                    alt={scan.objectName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>{scan.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(scan.createdAt).toLocaleDateString()}</span>
                    {scan.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">Demo Sample</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-base font-semibold text-white truncate">
                    {scan.objectName}
                  </h2>
                  <p className="text-xs text-slate-400 line-clamp-2">
                    {scan.analysis.object.description}
                  </p>
                </div>
              </button>

              <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] px-4 py-2.5">
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {scan.analysis.visibleComponents.length} parts · {scan.chatHistory.length} notes
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(scan.id)}
                    aria-label={
                      scan.isFavorite
                        ? `Unfavorite ${scan.objectName}`
                        : `Favorite ${scan.objectName}`
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <Heart
                      className={`h-4 w-4 ${scan.isFavorite ? 'fill-rose-400 text-rose-400' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {!scan.isDemo && (
                    <button
                      type="button"
                      onClick={() => onDeleteScan(scan.id)}
                      aria-label={`Delete ${scan.objectName}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
