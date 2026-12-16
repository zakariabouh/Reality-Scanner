import type {
  ConditionAssessment,
  ConditionSeverity,
  InternalsSchematic,
  ObjectAnalysisResult,
  ScanRecord,
  ScannedComponent,
} from '../types/scanner.ts';

export function clampNormalized(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < 0 || value > 1) return null;
  return Number(value.toFixed(4));
}

export function sanitizeConfidence(value: unknown, fallback = 0.5): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  if (value > 2 && value <= 100) return Number((value / 100).toFixed(2));
  return Math.max(0, Math.min(1, Number(value.toFixed(2))));
}

export function normalizeSeverity(value: unknown): ConditionSeverity {
  if (typeof value !== 'string') return 'Unknown';
  const v = value.trim().toLowerCase();
  if (v === 'good' || v === 'none' || v === 'normal') return 'Good';
  if (v === 'minor' || v === 'low') return 'Minor';
  if (v === 'moderate' || v === 'medium' || v === 'fair') return 'Moderate';
  if (v === 'severe' || v === 'high' || v === 'critical') return 'Severe';
  return 'Unknown';
}

export function validateComponent(raw: unknown, index: number): ScannedComponent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return null;

  const posRaw = obj.approximatePosition as Record<string, unknown> | null | undefined;
  let approximatePosition: { x: number; y: number } | null = null;
  if (posRaw && typeof posRaw === 'object') {
    const x = clampNormalized(posRaw.x);
    const y = clampNormalized(posRaw.y);
    if (x !== null && y !== null) {
      approximatePosition = { x, y };
    }
  }

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `component_${String(index + 1).padStart(2, '0')}`,
    name,
    description: typeof obj.description === 'string' ? obj.description : 'Visible sub-component identified in frame.',
    function: typeof obj.function === 'string' ? obj.function : 'Supports primary object operation.',
    howItWorks: typeof obj.howItWorks === 'string' ? obj.howItWorks : 'Operates as part of the main assembly.',
    importance: typeof obj.importance === 'string' ? obj.importance : 'Essential to intended performance.',
    commonProblems: Array.isArray(obj.commonProblems) ? obj.commonProblems.filter((x): x is string => typeof x === 'string') : [],
    maintenanceTips: Array.isArray(obj.maintenanceTips) ? obj.maintenanceTips.filter((x): x is string => typeof x === 'string') : [],
    identificationConfidence: sanitizeConfidence(obj.identificationConfidence, 0.7),
    approximatePosition,
  };
}

export function validateConditionAssessment(raw: unknown): ConditionAssessment {
  const defaultNotice =
    'Visual assessment reflects surface observations only. It cannot verify internal mechanical or electrical safety. Consult a qualified technician for structural, electrical, or automotive safety checks.';

  if (!raw || typeof raw !== 'object') {
    return {
      overallCondition: 'Unknown',
      findings: [],
      limitations: ['Insufficient visual detail to perform an automated condition check.'],
      professionalInspectionRecommended: false,
      safetyNotice: defaultNotice,
    };
  }

  const obj = raw as Record<string, unknown>;
  const findingsRaw = Array.isArray(obj.findings) ? obj.findings : [];
  const findings = findingsRaw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const f = item as Record<string, unknown>;
      const issue = typeof f.issue === 'string' ? f.issue.trim() : '';
      if (!issue) return null;
      return {
        issue,
        severity: normalizeSeverity(f.severity),
        description: typeof f.description === 'string' ? f.description : '',
        possibleCauses: Array.isArray(f.possibleCauses)
          ? f.possibleCauses.filter((x): x is string => typeof x === 'string')
          : [],
        recommendedActions: Array.isArray(f.recommendedActions)
          ? f.recommendedActions.filter((x): x is string => typeof x === 'string')
          : [],
        confidence: sanitizeConfidence(f.confidence, 0.65),
      };
    })
    .filter((f): f is NonNullable<typeof f> => f !== null);

  const hasSevere = findings.some((f) => f.severity === 'Severe' || f.severity === 'Moderate');

  return {
    overallCondition: typeof obj.overallCondition === 'string' && obj.overallCondition.trim() ? obj.overallCondition.trim() : 'Unknown',
    findings,
    limitations: Array.isArray(obj.limitations)
      ? obj.limitations.filter((x): x is string => typeof x === 'string')
      : ['Single-angle photograph cannot verify internal wear or hidden fasteners.'],
    professionalInspectionRecommended:
      typeof obj.professionalInspectionRecommended === 'boolean' ? obj.professionalInspectionRecommended : hasSevere,
    safetyNotice: typeof obj.safetyNotice === 'string' && obj.safetyNotice.trim() ? obj.safetyNotice.trim() : defaultNotice,
  };
}

export function validateObjectAnalysis(raw: unknown): ObjectAnalysisResult {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const objectBlock = (obj.object && typeof obj.object === 'object' ? obj.object : {}) as Record<string, unknown>;
  const overviewBlock = (obj.overview && typeof obj.overview === 'object' ? obj.overview : {}) as Record<string, unknown>;

  const name = typeof objectBlock.name === 'string' && objectBlock.name.trim()
    ? objectBlock.name.trim()
    : 'Unidentified Subject';
  const confidence = sanitizeConfidence(objectBlock.confidence, 0.5);
  const isUnclear = Boolean(obj.isUnclear) || confidence < 0.28;

  const rawSteps = Array.isArray(overviewBlock.howItWorksSteps) ? overviewBlock.howItWorksSteps : [];
  const howItWorksSteps = rawSteps
    .map((s, idx) => {
      if (!s || typeof s !== 'object') return null;
      const step = s as Record<string, unknown>;
      const title = typeof step.title === 'string' ? step.title.trim() : '';
      const explanation = typeof step.explanation === 'string' ? step.explanation.trim() : '';
      if (!title || !explanation) return null;
      return {
        stepNumber: typeof step.stepNumber === 'number' ? step.stepNumber : idx + 1,
        title,
        explanation,
        visualCue: typeof step.visualCue === 'string' ? step.visualCue : 'Inspect assembly stage',
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  const rawComponents = Array.isArray(obj.visibleComponents) ? obj.visibleComponents : [];
  const visibleComponents = rawComponents
    .map((c, idx) => validateComponent(c, idx))
    .filter((c): c is ScannedComponent => c !== null);

  return {
    isUnclear,
    clarificationPrompt:
      typeof obj.clarificationPrompt === 'string' && obj.clarificationPrompt.trim()
        ? obj.clarificationPrompt.trim()
        : isUnclear
          ? 'The image appears too blurry, dark, or cropped to identify reliably. Please retake in clear lighting.'
          : undefined,
    object: {
      name,
      category: typeof objectBlock.category === 'string' && objectBlock.category.trim() ? objectBlock.category.trim() : 'Everyday Objects',
      subcategory: typeof objectBlock.subcategory === 'string' ? objectBlock.subcategory.trim() : 'General Object',
      description:
        typeof objectBlock.description === 'string' && objectBlock.description.trim()
          ? objectBlock.description.trim()
          : 'Visual analysis completed based on visible external features.',
      material: typeof objectBlock.material === 'string' ? objectBlock.material : undefined,
      approximateConditionSummary:
        typeof objectBlock.approximateConditionSummary === 'string' ? objectBlock.approximateConditionSummary : undefined,
      otherVisibleObjects: Array.isArray(objectBlock.otherVisibleObjects)
        ? objectBlock.otherVisibleObjects.filter((x): x is string => typeof x === 'string')
        : [],
      confidence,
      identificationNotes: Array.isArray(objectBlock.identificationNotes)
        ? objectBlock.identificationNotes.filter((x): x is string => typeof x === 'string')
        : [],
    },
    overview: {
      purpose:
        typeof overviewBlock.purpose === 'string' && overviewBlock.purpose.trim()
          ? overviewBlock.purpose.trim()
          : 'Used for its standard functional role.',
      howItWorks:
        typeof overviewBlock.howItWorks === 'string' && overviewBlock.howItWorks.trim()
          ? overviewBlock.howItWorks.trim()
          : 'Operates through coordinated interaction of its visible components.',
      howItWorksSteps,
      interestingFacts: Array.isArray(overviewBlock.interestingFacts)
        ? overviewBlock.interestingFacts.filter((x): x is string => typeof x === 'string')
        : [],
    },
    visibleComponents,
    conditionAssessment: validateConditionAssessment(obj.conditionAssessment),
    suggestedQuestions: Array.isArray(obj.suggestedQuestions)
      ? obj.suggestedQuestions.filter((x): x is string => typeof x === 'string').slice(0, 5)
      : [
          `What are the main maintenance steps for ${name}?`,
          `Which visible component fails most often?`,
          `How does ${name} work step by step?`,
        ],
  };
}

export function validateInternalsSchematic(raw: unknown, objectName: string): InternalsSchematic {
  const defaultDisclaimer =
    'Illustrative educational schematic. A standard camera cannot see through opaque housings; internal assemblies shown here represent typical architecture rather than verified internal state of your specific unit.';

  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawParts = Array.isArray(obj.parts) ? obj.parts : [];
  const parts = rawParts
    .map((p, idx) => {
      if (!p || typeof p !== 'object') return null;
      const item = p as Record<string, unknown>;
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (!name) return null;
      const pos = item.schematicPosition as Record<string, unknown> | undefined;
      const x = clampNormalized(pos?.x) ?? Number((0.2 + ((idx % 3) * 0.3)).toFixed(2));
      const y = clampNormalized(pos?.y) ?? Number((0.25 + Math.floor(idx / 3) * 0.28).toFixed(2));
      return {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `internal_${idx + 1}`,
        name,
        layer: typeof item.layer === 'string' && item.layer.trim() ? item.layer.trim() : 'Core Mechanism',
        role: typeof item.role === 'string' ? item.role : 'Internal structural or functional subsystem.',
        howItWorks: typeof item.howItWorks === 'string' ? item.howItWorks : 'Coordinates inside the sealed enclosure.',
        schematicPosition: { x, y },
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  return {
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : `${objectName} — Internal Architecture`,
    disclaimer: typeof obj.disclaimer === 'string' && obj.disclaimer.trim() ? obj.disclaimer.trim() : defaultDisclaimer,
    illustrationNote:
      typeof obj.illustrationNote === 'string' && obj.illustrationNote.trim()
        ? obj.illustrationNote.trim()
        : 'Tap any layer or schematic node below to inspect typical internal subsystems.',
    parts,
    schematicSvgPrompt: typeof obj.schematicSvgPrompt === 'string' ? obj.schematicSvgPrompt : undefined,
    generatedDiagramUrl: typeof obj.generatedDiagramUrl === 'string' ? obj.generatedDiagramUrl : undefined,
  };
}

export function filterScanHistory(
  scans: ScanRecord[],
  query: string,
  category: string,
  favoritesOnly = false,
): ScanRecord[] {
  const q = query.trim().toLowerCase();
  return scans.filter((scan) => {
    if (favoritesOnly && !scan.isFavorite) return false;
    if (category && category !== 'All' && scan.category.toLowerCase() !== category.toLowerCase()) {
      return false;
    }
    if (!q) return true;
    const inName = scan.objectName.toLowerCase().includes(q);
    const inCategory = scan.category.toLowerCase().includes(q);
    const inSubcategory = scan.subcategory.toLowerCase().includes(q);
    const inDesc = scan.analysis.object.description.toLowerCase().includes(q);
    const inComponents = scan.analysis.visibleComponents.some((c) =>
      c.name.toLowerCase().includes(q),
    );
    return inName || inCategory || inSubcategory || inDesc || inComponents;
  });
}

export function parseDataUrlImage(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  return { mimeType, base64: match[2] };
}
