import { AlertCircle, ArrowRight, Compass, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { CURATED_DISCOVER_TOPICS } from '../data/demoScans';
import type { DiscoverTopic } from '../types/scanner';

interface DiscoverViewProps {
  initialQuery?: string | null;
  onConsumeInitialQuery?: () => void;
  onAskDiscover: (query: string) => Promise<DiscoverTopic>;
}

const DISCOVER_FILTERS = ['All', 'Automotive', 'Technology', 'Machinery', 'Nature'];

export function DiscoverView({
  initialQuery,
  onConsumeInitialQuery,
  onAskDiscover,
}: DiscoverViewProps) {
  const [query, setQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [activeTopic, setActiveTopic] = useState<DiscoverTopic | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (searchQuery: string) => {
    const trimmed = searchQuery.trim();
    if (!trimmed || isLoading) return;
    setQuery(trimmed);
    setIsLoading(true);
    setError(null);
    try {
      const result = await onAskDiscover(trimmed);
      setActiveTopic(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate explanation.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      runSearch(initialQuery);
      onConsumeInitialQuery?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  const filteredCurated = CURATED_DISCOVER_TOPICS.filter((topic) =>
    selectedFilter === 'All' ? true : topic.category === selectedFilter,
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Discover & Learn
        </h1>
        <p className="text-sm text-slate-400 max-w-2xl">
          Explore how machines, electronics, vehicles, and natural systems work — even before scanning anything.
        </p>
      </div>

      {/* AI-Powered Search Bar */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about anything... (e.g. How does a turbocharger work?)"
            aria-label="Ask about anything"
            className="w-full min-h-[48px] rounded-xl border border-white/10 bg-[#111622] pl-11 pr-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!query.trim() || isLoading}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          <span>{isLoading ? 'Explaining...' : 'Explain Concept'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Topic / AI Explanation Panel */}
      {activeTopic && (
        <section
          aria-live="polite"
          data-testid="discover-result-card"
          className="rounded-2xl border border-cyan-400/30 bg-[#111622] p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-cyan-300 font-medium">
                {activeTopic.category} · {activeTopic.subtitle}
              </div>
              <h2 className="text-2xl font-semibold text-white">{activeTopic.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTopic(null)}
              className="self-start rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
            >
              Close
            </button>
          </div>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{activeTopic.summary}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-white/[0.06]">
            <div>
              <h3 className="text-xs font-semibold text-slate-400">
                Core Principles
              </h3>
              <ul className="mt-2 space-y-2 text-sm text-slate-300 list-disc pl-5">
                {activeTopic.keyPrinciples.map((p, idx) => (
                  <li key={idx}>{p}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-400">
                Key Components & Elements
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {activeTopic.components.join(' · ')}
              </p>
              {activeTopic.funFact && (
                <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0B0F18] p-4 text-xs text-slate-300">
                  <span className="font-semibold text-cyan-300">Did You Know? </span>
                  {activeTopic.funFact}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Curated Knowledge Library */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-base font-semibold text-white">
            <Compass className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <span>Featured Technical & Science Guides</span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {DISCOVER_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedFilter(cat)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedFilter === cat
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'bg-[#111622] text-slate-400 hover:text-white border border-white/[0.08]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCurated.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => setActiveTopic(topic)}
              className="group flex flex-col sm:flex-row overflow-hidden rounded-xl border border-white/[0.08] bg-[#111622] text-left transition-colors hover:border-cyan-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {topic.imageUrl && (
                <div className="sm:w-44 aspect-[4/3] sm:aspect-auto shrink-0 overflow-hidden bg-slate-900">
                  <img
                    src={topic.imageUrl}
                    alt={topic.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              )}
              <div className="p-5 flex-1 space-y-2">
                <div className="text-xs text-cyan-300 font-medium">
                  {topic.category} · {topic.subtitle}
                </div>
                <h3 className="text-base font-semibold text-white">{topic.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                  {topic.summary}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
