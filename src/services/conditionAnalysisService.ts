import type { ConditionAssessment } from '../types/scanner.ts';
import { parseDataUrlImage, validateConditionAssessment } from '../utils/scannerLogic.ts';
import { getGeminiClient, safeParseJson, withRetry } from './geminiClient.ts';

const CONDITION_SCHEMA = {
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
};

export async function runConditionInspection(
  imageDataUrl: string,
  objectName?: string,
  focusNotes?: string,
): Promise<ConditionAssessment> {
  const parsed = parseDataUrlImage(imageDataUrl);
  if (!parsed) {
    throw new Error('Invalid image payload for condition check.');
  }

  const ai = getGeminiClient();
  const prompt = `Perform an AI Condition Check on this ${objectName || 'object'}.
${focusNotes ? `User focus area: ${focusNotes}` : ''}

Examine visible surface indicators ONLY: cracks, rust, corrosion, scratches, deformation, fluid leaks, broken/missing fasteners, heat discoloration, leaf discoloration/pests, or visible wear.
RULES:
- Severity must be one of: "Good", "Minor", "Moderate", "Severe", "Unknown".
- Overall condition must be one of: "Good", "Fair", "Poor", "Critical", "Unknown".
- Explicitly distinguish visible observations from possible causes.
- NEVER claim an object is mechanically, structurally, or electrically safe based on a photograph alone.
- If the object involves electricity, vehicles, load-bearing structures, pressure, or machinery with moderate/severe wear, set "professionalInspectionRecommended": true.`;

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        'You are a careful visual inspection specialist. Never fabricate hidden damage or guarantee safety from a single photograph.',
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
        schema: CONDITION_SCHEMA,
      },
      store: false,
    }),
  );

  const rawJson = safeParseJson(interaction.output_text);
  if (!rawJson) {
    throw new Error('Failed to parse condition assessment response.');
  }
  return validateConditionAssessment(rawJson);
}
