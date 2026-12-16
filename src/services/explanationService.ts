import type { DiscoverTopic, InternalsSchematic } from '../types/scanner.ts';
import { validateInternalsSchematic } from '../utils/scannerLogic.ts';
import { getGeminiClient, safeParseJson, withRetry } from './geminiClient.ts';

const INTERNALS_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    disclaimer: { type: 'string' },
    illustrationNote: { type: 'string' },
    parts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          layer: { type: 'string' },
          role: { type: 'string' },
          howItWorks: { type: 'string' },
          schematicPosition: {
            type: 'object',
            properties: {
              x: { type: 'number' },
              y: { type: 'number' },
            },
            required: ['x', 'y'],
          },
        },
        required: ['id', 'name', 'layer', 'role', 'howItWorks', 'schematicPosition'],
      },
    },
  },
  required: ['title', 'disclaimer', 'illustrationNote', 'parts'],
};

const DISCOVER_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    category: { type: 'string' },
    subtitle: { type: 'string' },
    summary: { type: 'string' },
    keyPrinciples: { type: 'array', items: { type: 'string' } },
    components: { type: 'array', items: { type: 'string' } },
    funFact: { type: 'string' },
  },
  required: ['title', 'category', 'subtitle', 'summary', 'keyPrinciples', 'components', 'funFact'],
};

export async function generateInternalsSchematic(
  objectName: string,
  category: string,
  subcategory?: string,
): Promise<InternalsSchematic> {
  const ai = getGeminiClient();

  const prompt = `Create an educational "Explore Internals" layered schematic breakdown for: ${objectName} (${category}${subcategory ? ` / ${subcategory}` : ''}).

IMPORTANT HONESTY RULE:
- State clearly in "disclaimer" that a normal camera cannot see hidden internal parts; this is a typical architectural schematic for educational understanding, not a scan of unseen internals inside the user's specific unit.
- Provide 5 to 7 typical internal subsystems grouped by layer ("Outer Assembly", "Core Mechanism", or "Sub-Assembly").
- Position each part cleanly across a normalized schematic diagram canvas (x from 0.15 to 0.85, y from 0.18 to 0.82) without overlapping nodes.`;

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        'You are an engineering educator creating clear, honest exploded-view educational schematics.',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: INTERNALS_SCHEMA,
      },
      store: false,
    }),
  );

  const rawJson = safeParseJson(interaction.output_text);
  if (!rawJson) {
    throw new Error('Could not generate internal architecture schematic.');
  }
  return validateInternalsSchematic(rawJson, objectName);
}

export async function generateDiscoverExplanation(query: string): Promise<DiscoverTopic> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error('Please enter a topic or question to explore.');
  }

  const ai = getGeminiClient();
  const prompt = `Explain the following object, mechanism, or scientific concept clearly for Reality Scanner Discover: "${trimmed}".
Categorize it under one of: Technology, Automotive, Nature, Electronics, Machinery, Architecture, Everyday Objects, Food & Nutrition.
Provide a concise summary, 3 to 4 key operating principles, 4 to 6 major components or elements, and 1 memorable fact.`;

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction:
        'You are an engaging, scientifically accurate technical educator. Keep explanations clear, concise, and grounded.',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: DISCOVER_SCHEMA,
      },
      store: false,
    }),
  );

  const raw = safeParseJson(interaction.output_text) as Record<string, unknown> | null;
  if (!raw) {
    throw new Error('Could not generate explanation for this topic.');
  }

  return {
    id: `discover_${Date.now()}`,
    title: typeof raw.title === 'string' ? raw.title : trimmed,
    category: typeof raw.category === 'string' ? raw.category : 'Technology',
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle : 'Visual Intelligence Guide',
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    keyPrinciples: Array.isArray(raw.keyPrinciples)
      ? raw.keyPrinciples.filter((x): x is string => typeof x === 'string')
      : [],
    components: Array.isArray(raw.components)
      ? raw.components.filter((x): x is string => typeof x === 'string')
      : [],
    funFact: typeof raw.funFact === 'string' ? raw.funFact : '',
  };
}
