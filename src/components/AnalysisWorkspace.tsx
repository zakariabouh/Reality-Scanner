import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  Heart,
  Layers,
  MessageSquare,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type {
  ChatMessage,
  ConditionSeverity,
  InternalsSchematic,
  ScanRecord,
  ScannedComponent,
} from '../types/scanner';
import { ComponentExplorer } from './ComponentExplorer';

export type AnalysisTab =
  | 'overview'
  | 'components'
  | 'how-it-works'
  | 'condition'
  | 'internals'
  | 'ask-ai';

interface AnalysisWorkspaceProps {
  scan: ScanRecord;
  enableVoiceInput: boolean;
  onBack: () => void;
  onToggleFavorite: (scanId: string) => void;
  onRunDeepCondition: (scan: ScanRecord, focusNotes?: string) => Promise<void>;
  onLoadInternals: (scan: ScanRecord) => Promise<InternalsSchematic>;
  onSendChat: (
    scan: ScanRecord,
    question: string,
    focusedComponentName?: string,
  ) => Promise<void>;
  onRetakeOrRescan: () => void;
}

const SEVERITY_STYLES: Record<
  ConditionSeverity,
  { text: string; border: string; bg: string; label: string }
> = {
  Good: {
    text: 'text-emerald-300',
    border: 'border-emerald-500/30',
    bg: 'bg-emerald-500/10',
    label: 'Good',
  },
  Minor: {
    text: 'text-cyan-300',
    border: 'border-cyan-500/30',
    bg: 'bg-cyan-500/10',
    label: 'Minor',
  },
  Moderate: {
    text: 'text-amber-300',
    border: 'border-amber-500/30',
    bg: 'bg-amber-500/10',
    label: 'Moderate',
  },
  Severe: {
    text: 'text-rose-300',
    border: 'border-rose-500/30',
    bg: 'bg-rose-500/10',
    label: 'Severe',
  },
  Unknown: {
    text: 'text-slate-300',
    border: 'border-slate-500/30',
    bg: 'bg-slate-500/10',
    label: 'Unknown',
  },
};

export function AnalysisWorkspace({
  scan,
  enableVoiceInput,
  onBack,
  onToggleFavorite,
  onRunDeepCondition,
  onLoadInternals,
  onSendChat,
  onRetakeOrRescan,
}: AnalysisWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<AnalysisTab>('overview');
  const [activeStepIndex, setActiveStepIndex] = useState(0);

  // Condition state
  const [focusNotes, setFocusNotes] = useState('');
  const [isConditionLoading, setIsConditionLoading] = useState(false);
  const [conditionError, setConditionError] = useState<string | null>(null);

  // Explore Internals state
  const [isInternalsLoading, setIsInternalsLoading] = useState(false);
  const [internalsError, setInternalsError] = useState<string | null>(null);
  const [selectedInternalId, setSelectedInternalId] = useState<string | null>(null);

  // Ask AI state
  const [chatInput, setChatInput] = useState('');
  const [focusedComponent, setFocusedComponent] = useState<string | undefined>(undefined);
  const [isChatSending, setIsChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const { analysis } = scan;
  const condition = scan.condition ?? analysis.conditionAssessment;
  const steps = analysis.overview.howItWorksSteps;
  const currentStep = steps[activeStepIndex] ?? null;

  useEffect(() => {
    setActiveStepIndex(0);
    setConditionError(null);
    setInternalsError(null);
    setChatError(null);
    setFocusedComponent(undefined);
    if (scan.internals?.parts?.[0]) {
      setSelectedInternalId(scan.internals.parts[0].id);
    } else {
      setSelectedInternalId(null);
    }
  }, [scan.id, scan.internals]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [scan.chatHistory.length]);

  const handleOpenInternals = async () => {
    setActiveTab('internals');
    if (scan.internals || isInternalsLoading) return;
    setIsInternalsLoading(true);
    setInternalsError(null);
    try {
      const schematic = await onLoadInternals(scan);
      if (schematic.parts[0]) {
        setSelectedInternalId(schematic.parts[0].id);
      }
    } catch (err) {
      setInternalsError(err instanceof Error ? err.message : 'Unable to load internal schematic.');
    } finally {
      setIsInternalsLoading(false);
    }
  };

  const handleRunCondition = async (e: FormEvent) => {
    e.preventDefault();
    if (isConditionLoading) return;
    setIsConditionLoading(true);
    setConditionError(null);
    try {
      await onRunDeepCondition(scan, focusNotes.trim() || undefined);
    } catch (err) {
      setConditionError(err instanceof Error ? err.message : 'Condition inspection failed.');
    } finally {
      setIsConditionLoading(false);
    }
  };

  const submitChatQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isChatSending) return;
    setChatInput('');
    setIsChatSending(true);
    setChatError(null);
    try {
      await onSendChat(scan, trimmed, focusedComponent);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to send question.');
    } finally {
      setIsChatSending(false);
    }
  };

  const handleAskAboutComponent = (component: ScannedComponent) => {
    setFocusedComponent(component.name);
    setActiveTab('ask-ai');
  };

  const handleVoiceCapture = () => {
    if (!enableVoiceInput) return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setChatError('Voice dictation is not supported in this browser.');
      return;
    }

    try {
      const recognition = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setIsListening(true);
      setChatError(null);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setChatInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
        setChatError('Microphone permission denied or speech capture failed.');
      };
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
      setChatError('Could not initialize voice recognition.');
    }
  };

  const tabs: Array<{ id: AnalysisTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'components', label: `Components (${analysis.visibleComponents.length})` },
    { id: 'how-it-works', label: 'How It Works' },
    { id: 'condition', label: 'Condition Check' },
    { id: 'internals', label: 'Explore Internals' },
    { id: 'ask-ai', label: 'Ask AI' },
  ];

  const selectedInternalPart =
    scan.internals?.parts.find((p) => p.id === selectedInternalId) ??
    scan.internals?.parts[0] ??
    null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to previous screen"
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111622] text-slate-300 hover:text-white hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{analysis.object.category}</span>
              <span aria-hidden="true">·</span>
              <span>{analysis.object.subcategory}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-cyan-300">
                {(analysis.object.confidence * 100).toFixed(0)}% match
              </span>
              {scan.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">Demo Sample</span>
                </>
              )}
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              {analysis.object.name}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onToggleFavorite(scan.id)}
            aria-label={scan.isFavorite ? 'Remove from favorites' : 'Save to favorites'}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              scan.isFavorite
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                : 'border-white/10 bg-[#111622] text-slate-300 hover:text-white'
            }`}
          >
            <Heart
              className={`h-4 w-4 ${scan.isFavorite ? 'fill-rose-400 text-rose-400' : ''}`}
              aria-hidden="true"
            />
            <span>{scan.isFavorite ? 'Favorited' : 'Favorite'}</span>
          </button>
          <button
            type="button"
            onClick={onRetakeOrRescan}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-white/10 bg-[#111622] px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/40 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RefreshCw className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span>New Scan</span>
          </button>
        </div>
      </div>

      {/* Uncertainty Clarification Warning */}
      {analysis.isUnclear && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-amber-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Low visual certainty</p>
              <p className="text-xs text-amber-200/90 mt-0.5">
                {analysis.clarificationPrompt ||
                  'Please capture another photograph with clearer focus and lighting for higher accuracy.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetakeOrRescan}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0"
          >
            Retake Photo
          </button>
        </div>
      )}

      {/* Workspace Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Object exploration modes"
        className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111622] p-1.5"
      >
        {tabs.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => {
                if (t.id === 'internals') {
                  handleOpenInternals();
                } else {
                  setActiveTab(t.id);
                }
              }}
              className={`min-h-[40px] rounded-lg px-4 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isActive
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
              <img
                src={scan.imageDataUrl}
                alt={analysis.object.name}
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-[420px] object-contain mx-auto"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('components')}
                className="min-h-[44px] rounded-xl border border-white/10 bg-[#111622] px-4 py-2.5 text-xs font-semibold text-cyan-300 hover:border-cyan-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Explore {analysis.visibleComponents.length} Components
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ask-ai')}
                className="min-h-[44px] rounded-xl bg-cyan-500/15 border border-cyan-400/30 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Ask AI Assistant
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Visual Summary</h2>
                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                  {analysis.object.description}
                </p>
              </div>
              <div className="pt-4 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-400">
                    Primary Purpose
                  </h3>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                    {analysis.overview.purpose}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-400">
                    Materials & Build
                  </h3>
                  <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                    {analysis.object.material || 'Mixed structural materials based on visible finish.'}
                  </p>
                </div>
              </div>
              <div className="pt-4 border-t border-white/[0.06]">
                <h3 className="text-xs font-semibold text-slate-400">
                  Operating Principle
                </h3>
                <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                  {analysis.overview.howItWorks}
                </p>
              </div>
            </div>

            {analysis.overview.interestingFacts.length > 0 && (
              <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-2.5">
                <h2 className="text-sm font-semibold text-white">Key Engineering & Science Notes</h2>
                <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
                  {analysis.overview.interestingFacts.map((fact, idx) => (
                    <li key={idx}>{fact}</li>
                  ))}
                </ul>
              </div>
            )}

            {(analysis.object.identificationNotes.length > 0 ||
              (analysis.object.otherVisibleObjects && analysis.object.otherVisibleObjects.length > 0)) && (
              <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-3">
                {analysis.object.identificationNotes.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-400">
                      Identification Scope & Notes
                    </h3>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-300 list-disc pl-4">
                      {analysis.object.identificationNotes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {analysis.object.otherVisibleObjects && analysis.object.otherVisibleObjects.length > 0 && (
                  <div className="pt-2 border-t border-white/[0.06]">
                    <h3 className="text-xs font-semibold text-slate-400">
                      Other Visible Context
                    </h3>
                    <p className="mt-1 text-xs text-slate-300">
                      {analysis.object.otherVisibleObjects.join(' · ')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COMPONENT EXPLORER */}
      {activeTab === 'components' && (
        <ComponentExplorer
          imageUrl={scan.imageDataUrl}
          objectName={analysis.object.name}
          components={analysis.visibleComponents}
          onAskAboutComponent={handleAskAboutComponent}
        />
      )}

      {/* TAB 3: HOW IT WORKS — STEP BY STEP */}
      {activeTab === 'how-it-works' && (
        <div className="space-y-6">
          {steps.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-2">
              <h2 className="text-base font-semibold text-white">How It Works</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{analysis.overview.howItWorks}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Interactive Stage Diagram */}
              <div className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-cyan-300 tabular-nums">
                    Stage {activeStepIndex + 1} of {steps.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={activeStepIndex === 0}
                      onClick={() => setActiveStepIndex((i) => Math.max(0, i - 1))}
                      aria-label="Previous mechanism step"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0D1119] text-slate-200 hover:border-cyan-400/40 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={activeStepIndex === steps.length - 1}
                      onClick={() => setActiveStepIndex((i) => Math.min(steps.length - 1, i + 1))}
                      aria-label="Next mechanism step"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0D1119] text-slate-200 hover:border-cyan-400/40 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Sequential Schematic Flow Diagram */}
                <div className="rounded-xl border border-white/[0.06] bg-[#090C12] p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    {steps.map((s, idx) => {
                      const isCurrent = idx === activeStepIndex;
                      const isPast = idx < activeStepIndex;
                      return (
                        <button
                          key={s.stepNumber}
                          type="button"
                          onClick={() => setActiveStepIndex(idx)}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                            isCurrent
                              ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                              : isPast
                                ? 'border-white/15 bg-white/[0.04] text-slate-200'
                                : 'border-white/[0.06] bg-transparent text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          <span className="font-mono tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="truncate max-w-[140px]">{s.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {currentStep && (
                  <div className="space-y-3">
                    <h2 className="text-xl font-semibold text-white">
                      {currentStep.stepNumber}. {currentStep.title}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                      {currentStep.explanation}
                    </p>
                    <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-4 py-3 text-xs text-cyan-200">
                      <span className="font-semibold">Visual Cue: </span>
                      {currentStep.visualCue}
                    </div>
                  </div>
                )}
              </div>

              {/* Full Sequence List */}
              <div className="lg:col-span-5 space-y-2.5">
                {steps.map((step, idx) => {
                  const active = idx === activeStepIndex;
                  return (
                    <button
                      key={step.stepNumber}
                      type="button"
                      onClick={() => setActiveStepIndex(idx)}
                      className={`w-full rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        active
                          ? 'border-cyan-400/50 bg-[#151E2E]'
                          : 'border-white/[0.08] bg-[#111622] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-xs text-cyan-300 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-semibold text-white">{step.title}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 line-clamp-2">{step.explanation}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: AI CONDITION CHECK */}
      {activeTab === 'condition' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            {/* Overall Condition & Safety Banner */}
            <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400">Overall Surface Assessment</div>
                  <h2 className="mt-1 text-2xl font-semibold text-white">
                    Condition: {condition.overallCondition}
                  </h2>
                </div>
                {condition.professionalInspectionRecommended ? (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200">
                    <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Qualified Professional Inspection Recommended</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-200">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>No Severe Surface Anomalies Detected</span>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-white/10 bg-[#090C12] p-4 text-xs text-slate-300 leading-relaxed">
                <span className="font-semibold text-white">Important Safety Boundary: </span>
                {condition.safetyNotice}
              </div>
            </div>

            {/* Findings List */}
            {condition.findings.length === 0 ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-6 text-sm text-slate-300">
                No visible surface damage, corrosion, or deformation was flagged in this image. Run a focused Condition Check on the right if you want to inspect a specific area closely.
              </div>
            ) : (
              <div className="space-y-3">
                {condition.findings.map((finding, idx) => {
                  const style = SEVERITY_STYLES[finding.severity] ?? SEVERITY_STYLES.Unknown;
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-white/[0.08] bg-[#111622] p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-white">{finding.issue}</h3>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${style.border} ${style.bg} ${style.text}`}
                        >
                          <span>Severity: {style.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {(finding.confidence * 100).toFixed(0)}%
                          </span>
                        </span>
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed">{finding.description}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.06]">
                        {finding.possibleCauses.length > 0 && (
                          <div>
                            <h4 className="text-xs font-semibold text-slate-400">Possible Causes</h4>
                            <ul className="mt-1 space-y-1 text-xs text-slate-300 list-disc pl-4">
                              {finding.possibleCauses.map((c, i) => (
                                <li key={i}>{c}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {finding.recommendedActions.length > 0 && (
                          <div>
                            <h4 className="text-xs font-semibold text-slate-400">
                              Recommended Next Steps
                            </h4>
                            <ul className="mt-1 space-y-1 text-xs text-slate-300 list-disc pl-4">
                              {finding.recommendedActions.map((a, i) => (
                                <li key={i}>{a}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {condition.limitations.length > 0 && (
              <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-5 space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-400">
                  Visual Inspection Limitations
                </h3>
                <ul className="space-y-1 text-xs text-slate-400 list-disc pl-4">
                  {condition.limitations.map((lim, i) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Focused Re-Inspection Form */}
          <aside className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#111622] p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Wrench className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <span>Run Focused Condition Check</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Ask Gemini to re-examine the image specifically for wear, leaks, cracks, corrosion, or surface discoloration.
            </p>
            <form onSubmit={handleRunCondition} className="space-y-3">
              <div>
                <label htmlFor="condition-focus" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Area or symptom to focus on (optional)
                </label>
                <input
                  id="condition-focus"
                  type="text"
                  value={focusNotes}
                  onChange={(e) => setFocusNotes(e.target.value)}
                  placeholder="e.g. battery terminals, lower leaf tip, belt edges"
                  className="w-full rounded-lg border border-white/10 bg-[#090C12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isConditionLoading}
                className="w-full min-h-[44px] rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                {isConditionLoading ? 'Inspecting Surface...' : 'Re-Run AI Condition Check'}
              </button>
              {conditionError && (
                <p role="alert" className="text-xs text-rose-300">
                  {conditionError}
                </p>
              )}
            </form>
          </aside>
        </div>
      )}

      {/* TAB 5: EXPLORE INTERNALS (Illustrative Schematic) */}
      {activeTab === 'internals' && (
        <div className="space-y-5">
          {isInternalsLoading && (
            <div className="rounded-xl border border-white/[0.08] bg-[#111622] p-8 text-center space-y-2">
              <Layers className="h-6 w-6 text-cyan-400 mx-auto animate-pulse" aria-hidden="true" />
              <p className="text-sm font-medium text-white">
                Generating educational internal architecture schematic...
              </p>
              <p className="text-xs text-slate-400">
                Mapping typical subsystems for {analysis.object.name}
              </p>
            </div>
          )}

          {internalsError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
            >
              <span>{internalsError}</span>
              <button
                type="button"
                onClick={handleOpenInternals}
                className="rounded-lg border border-rose-400/40 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500/20"
              >
                Retry
              </button>
            </div>
          )}

          {scan.internals && (
            <>
              {/* Mandatory Honesty Disclaimer */}
              <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-4 flex items-start gap-3">
                <Eye className="h-5 w-5 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-cyan-200">
                    Illustrative Educational Schematic (Not Real X-Ray Detection)
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {scan.internals.disclaimer}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Exploded Schematic Diagram Canvas */}
                <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#0B0F18] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-white">{scan.internals.title}</h2>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {scan.internals.parts.length} subsystems
                    </span>
                  </div>

                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#070A10]">
                    {/* Technical Schematic Grid */}
                    <svg
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full opacity-25"
                      viewBox="0 0 800 500"
                    >
                      <defs>
                        <pattern id="techGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                          <path
                            d="M 40 0 L 0 0 0 40"
                            fill="none"
                            stroke="#38BDF8"
                            strokeWidth="0.6"
                          />
                        </pattern>
                      </defs>
                      <rect width="800" height="500" fill="url(#techGrid)" />
                      <ellipse
                        cx="400"
                        cy="250"
                        rx="260"
                        ry="150"
                        fill="none"
                        stroke="#22D3EE"
                        strokeDasharray="6 6"
                        strokeWidth="1"
                      />
                      <ellipse
                        cx="400"
                        cy="250"
                        rx="155"
                        ry="88"
                        fill="none"
                        stroke="#60A5FA"
                        strokeDasharray="3 4"
                        strokeWidth="1"
                      />
                    </svg>

                    {scan.internals.parts.map((part, idx) => {
                      const isSelected = selectedInternalPart?.id === part.id;
                      return (
                        <button
                          key={part.id}
                          type="button"
                          onClick={() => setSelectedInternalId(part.id)}
                          style={{
                            left: `${(part.schematicPosition.x * 100).toFixed(1)}%`,
                            top: `${(part.schematicPosition.y * 100).toFixed(1)}%`,
                          }}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                            isSelected
                              ? 'z-20 scale-105 border-cyan-300 bg-cyan-500 text-slate-950 font-semibold shadow-lg'
                              : 'z-10 border-white/20 bg-[#111827]/95 text-slate-100 hover:border-cyan-400'
                          }`}
                        >
                          <span className="font-mono mr-1.5 opacity-75">{idx + 1}.</span>
                          <span>{part.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-400">{scan.internals.illustrationNote}</p>
                </div>

                {/* Selected Subsystem Details */}
                <div className="lg:col-span-5 space-y-3">
                  {selectedInternalPart && (
                    <div className="rounded-xl border border-white/10 bg-[#111622] p-5 space-y-3">
                      <div className="flex items-center gap-2 text-xs text-cyan-300">
                        <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{selectedInternalPart.layer}</span>
                      </div>
                      <h3 className="text-lg font-semibold text-white">
                        {selectedInternalPart.name}
                      </h3>
                      <div>
                        <div className="text-xs font-semibold text-slate-400">Role</div>
                        <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                          {selectedInternalPart.role}
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-400">How It Works</div>
                        <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                          {selectedInternalPart.howItWorks}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {scan.internals.parts.map((part, idx) => {
                      const active = selectedInternalPart?.id === part.id;
                      return (
                        <button
                          key={part.id}
                          type="button"
                          onClick={() => setSelectedInternalId(part.id)}
                          className={`w-full rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                            active
                              ? 'border-cyan-400/50 bg-cyan-500/10'
                              : 'border-white/[0.08] bg-[#111622] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white">
                              {idx + 1}. {part.name}
                            </span>
                            <span className="text-xs text-slate-400">{part.layer}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 6: CONTEXTUAL ASK AI CHAT */}
      {activeTab === 'ask-ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 flex flex-col rounded-xl border border-white/10 bg-[#111622] overflow-hidden min-h-[480px] max-h-[680px]">
            {/* Chat Context Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0D121C] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <span className="text-sm font-semibold text-white">
                  Ask AI about {analysis.object.name}
                </span>
              </div>
              {focusedComponent && (
                <button
                  type="button"
                  onClick={() => setFocusedComponent(undefined)}
                  className="text-xs text-cyan-300 hover:text-cyan-200"
                >
                  Focused: {focusedComponent} (clear)
                </button>
              )}
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {scan.chatHistory.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-200">
                    Ask anything about this {analysis.object.name}
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Your assistant remembers the scanned object, every mapped component, and surface findings throughout this conversation.
                  </p>
                </div>
              ) : (
                scan.chatHistory.map((msg: ChatMessage) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-cyan-500 text-slate-950 font-medium'
                          : 'border border-white/10 bg-[#171E2E] text-slate-100'
                      }`}
                    >
                      {msg.componentContext && msg.role === 'user' && (
                        <div className="text-[11px] opacity-75 mb-1">
                          Regarding: {msg.componentContext}
                        </div>
                      )}
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    </div>
                  </div>
                ))
              )}

              {isChatSending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-white/10 bg-[#171E2E] px-4 py-3 text-xs text-slate-300">
                    Thinking about {focusedComponent || analysis.object.name}...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Suggested Questions + Input */}
            <div className="border-t border-white/[0.08] bg-[#0D121C] p-4 space-y-3">
              {analysis.suggestedQuestions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {analysis.suggestedQuestions.map((q, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => submitChatQuestion(q)}
                      disabled={isChatSending}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-400/40 hover:text-white disabled:opacity-50 text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {chatError && (
                <p role="alert" className="text-xs text-rose-300">
                  {chatError}
                </p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitChatQuestion(chatInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={
                    focusedComponent
                      ? `Ask about ${focusedComponent}...`
                      : `Ask a question about ${analysis.object.name}...`
                  }
                  aria-label="Ask AI a question"
                  className="flex-1 min-h-[44px] rounded-xl border border-white/10 bg-[#090C12] px-4 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                {enableVoiceInput && (
                  <button
                    type="button"
                    onClick={handleVoiceCapture}
                    aria-label={isListening ? 'Listening for voice input' : 'Ask using voice input'}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isListening
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!chatInput.trim() || isChatSending}
                  aria-label="Send message"
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-cyan-500 px-4 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </div>
          </div>

          {/* Right Column: Component Quick-Focus Selector */}
          <aside className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#111622] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Focus Question on a Part</h3>
            <p className="text-xs text-slate-400">
              Select any visible component to focus your next question directly on it.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFocusedComponent(undefined)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  !focusedComponent
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-white/10 bg-[#090C12] text-slate-400 hover:text-white'
                }`}
              >
                Whole Object
              </button>
              {analysis.visibleComponents.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFocusedComponent(c.name)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    focusedComponent === c.name
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-white/10 bg-[#090C12] text-slate-300 hover:text-white'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
