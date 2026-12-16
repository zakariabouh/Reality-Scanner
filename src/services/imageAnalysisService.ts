import type { ObjectAnalysisResult } from '../types/scanner.ts';
import { parseDataUrlImage, validateObjectAnalysis } from '../utils/scannerLogic.ts';
import { getGeminiClient, safeParseJson, withRetry } from './geminiClient.ts';

const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB decoded cap

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    isUnclear: { type: 'boolean' },
    clarificationPrompt: { type: 'string' },
    object: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        category: { type: 'string' },
        subcategory: { type: 'string' },
        description: { type: 'string' },
        material: { type: 'string' },
        approximateConditionSummary: { type: 'string' },
        otherVisibleObjects: { type: 'array', items: { type: 'string' } },
        confidence: { type: 'number' },
        identificationNotes: { type: 'array', items: { type: 'string' } },
      },
      required: ['name', 'category', 'subcategory', 'description', 'confidence', 'identificationNotes'],
    },
    overview: {
      type: 'object',
      properties: {
        purpose: { type: 'string' },
        howItWorks: { type: 'string' },
        howItWorksSteps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              stepNumber: { type: 'integer' },
              title: { type: 'string' },
              explanation: { type: 'string' },
              visualCue: { type: 'string' },
            },
            required: ['stepNumber', 'title', 'explanation', 'visualCue'],
          },
        },
        interestingFacts: { type: 'array', items: { type: 'string' } },
      },
      required: ['purpose', 'howItWorks', 'howItWorksSteps', 'interestingFacts'],
    },
    visibleComponents: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          description: { type: 'string' },
          function: { type: 'string' },
          howItWorks: { type: 'string' },
          importance: { type: 'string' },
          commonProblems: { type: 'array', items: { type: 'string' } },
          maintenanceTips: { type: 'array', items: { type: 'string' } },
          identificationConfidence: { type: 'number' },
          approximatePosition: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
            },
            required: ['x', 'y'],
          },
        },
        required: [
          'id',
          'name',
          'description',
          'function',
          'howItWorks',
          'importance',
          'commonProblems',
          'maintenanceTips',
          'identificationConfidence',
        ],
      },
    },
    conditionAssessment: {
      type: 'object',
      properties: {
        overallCondition: { type: 'string' },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              issue: { type: 'string' },
              severity: { type: 'string' },
              description: { type: 'string' },
              possibleCauses: { type: 'array', items: { type: 'string' } },
              recommendedActions: { type: 'array', items: { type: 'string' } },
              confidence: { type: 'number' },
            },
            required: ['issue', 'severity', 'description', 'possibleCauses', 'recommendedActions', 'confidence'],
          },
        },
        limitations: { type: 'array', items: { type: 'string' } },
        professionalInspectionRecommended: { type: 'boolean' },
        safetyNotice: { type: 'string' },
      },
      required: ['overallCondition', 'findings', 'limitations', 'professionalInspectionRecommended', 'safetyNotice'],
    },
    suggestedQuestions: { type: 'array', items: { type: 'string' } },
  },
  required: ['isUnclear', 'object', 'overview', 'visibleComponents', 'conditionAssessment', 'suggestedQuestions'],
};

export async function analyzeCapturedImage(imageDataUrl: string): Promise<ObjectAnalysisResult> {
  const parsed = parseDataUrlImage(imageDataUrl);
  if (!parsed) {
    throw new Error('Invalid image payload. Expected a JPEG, PNG, or WebP data URL.');
  }
  const approxBytes = Math.floor((parsed.base64.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds the 6 MB upload limit. Please compress or retake the image.');
  }

  const ai = getGeminiClient();
  const prompt = `Analyze this photograph for Reality Scanner AI.
Identify the main subject across any category (Technology, Automotive, Nature, Electronics, Machinery, Architecture, Everyday Objects, Food & Nutrition, or Other).

STRICT ACCURACY & HONESTY RULES:
1. Recognize uncertainty: If the photo is too blurry, dark, occluded, or unclear to identify reliably, set "isUnclear": true and write a clear "clarificationPrompt" asking the user to retake the photo.
2. Never invent an exact model number, brand, or manufacturer unless clearly legible or unmistakable. Note uncertainty in "identificationNotes".
3. Visible Components: Identify up to 8 clearly visible external components. For each component, ONLY include "approximatePosition": { "x": 0..1, "y": 0..1 } (normalized top-left origin relative to the full image width/height) if you can genuinely localize that part in the photo. If you cannot confidently localize it, omit "approximatePosition".
4. How It Works: Break down how the object functions into 4 to 6 accurate sequential steps ("howItWorksSteps") tailored to the actual physical, biological, or mechanical mechanism shown.
5. Condition Assessment: Report only visible surface observations (scratches, corrosion, wear, leaks, yellowing, intact housing). Distinguish observations from assumptions. Never declare an electrical, structural, or automotive object safe from a photo alone.`;

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        'You are Reality Scanner AI, a multimodal technical expert, educator, and visual diagnostics assistant. Output strictly valid JSON matching the requested schema.',
      input: [
        {
          type: 'image',
          mime_type: parsed.mimeType,
          data: parsed.base64,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_SCHEMA,
      },
      store: false,
    }),
  );

  const rawJson = safeParseJson(interaction.output_text);
  if (!rawJson) {
    throw new Error('AI returned an unexpected format. Please retry the scan.');
  }

  return validateObjectAnalysis(rawJson);
}
