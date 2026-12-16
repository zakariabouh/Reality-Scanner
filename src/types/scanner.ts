export type ScanCategory =
  | 'Technology'
  | 'Automotive'
  | 'Nature'
  | 'Electronics'
  | 'Machinery'
  | 'Architecture'
  | 'Everyday Objects'
  | 'Food & Nutrition'
  | 'Other';

export interface ComponentPosition {
  x: number;
  y: number;
}

export interface ScannedComponent {
  id: string;
  name: string;
  description: string;
  function: string;
  howItWorks: string;
  importance: string;
  commonProblems: string[];
  maintenanceTips: string[];
  identificationConfidence: number;
  approximatePosition: ComponentPosition | null;
}

export interface HowItWorksStep {
  stepNumber: number;
  title: string;
  explanation: string;
  visualCue: string;
}

export interface ObjectAnalysisResult {
  isUnclear: boolean;
  clarificationPrompt?: string;
  object: {
    name: string;
    category: ScanCategory | string;
    subcategory: string;
    description: string;
    material?: string;
    approximateConditionSummary?: string;
    otherVisibleObjects?: string[];
    confidence: number;
    identificationNotes: string[];
  };
  overview: {
    purpose: string;
    howItWorks: string;
    howItWorksSteps: HowItWorksStep[];
    interestingFacts: string[];
  };
  visibleComponents: ScannedComponent[];
  conditionAssessment: ConditionAssessment;
  suggestedQuestions: string[];
}

export type ConditionSeverity = 'Good' | 'Minor' | 'Moderate' | 'Severe' | 'Unknown';

export interface ConditionFinding {
  issue: string;
  severity: ConditionSeverity;
  description: string;
  possibleCauses: string[];
  recommendedActions: string[];
  confidence: number;
}

export interface ConditionAssessment {
  overallCondition: 'Good' | 'Fair' | 'Poor' | 'Critical' | 'Unknown' | string;
  findings: ConditionFinding[];
  limitations: string[];
  professionalInspectionRecommended: boolean;
  safetyNotice: string;
}

export interface InternalPart {
  id: string;
  name: string;
  layer: 'Outer Assembly' | 'Core Mechanism' | 'Sub-Assembly' | string;
  role: string;
  howItWorks: string;
  schematicPosition: { x: number; y: number };
}

export interface InternalsSchematic {
  title: string;
  disclaimer: string;
  illustrationNote: string;
  parts: InternalPart[];
  schematicSvgPrompt?: string;
  generatedDiagramUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  componentContext?: string;
  timestamp: string;
}

export interface ScanRecord {
  id: string;
  objectName: string;
  category: string;
  subcategory: string;
  imageDataUrl: string;
  createdAt: string;
  isFavorite: boolean;
  isDemo?: boolean;
  analysis: ObjectAnalysisResult;
  condition?: ConditionAssessment;
  internals?: InternalsSchematic;
  chatHistory: ChatMessage[];
}

export interface DiscoverTopic {
  id: string;
  title: string;
  category: ScanCategory | string;
  subtitle: string;
  summary: string;
  keyPrinciples: string[];
  components: string[];
  funFact: string;
  imageUrl?: string;
}

export interface UserPreferences {
  autoSaveScans: boolean;
  enableVoiceInput: boolean;
  measurementUnit: 'metric' | 'imperial';
  compressUploads: boolean;
}
