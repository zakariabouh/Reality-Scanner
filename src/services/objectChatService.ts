import type { ChatMessage, ObjectAnalysisResult } from '../types/scanner.ts';
import { getGeminiClient, withRetry } from './geminiClient.ts';

export async function answerObjectQuestion(params: {
  question: string;
  analysis: ObjectAnalysisResult;
  chatHistory: ChatMessage[];
  focusedComponentName?: string;
}): Promise<string> {
  const { question, analysis, chatHistory, focusedComponentName } = params;
  const trimmed = question.trim();
  if (!trimmed) {
    throw new Error('Question cannot be empty.');
  }

  const ai = getGeminiClient();

  const contextSummary = [
    `Scanned Object: ${analysis.object.name} (${analysis.object.category} / ${analysis.object.subcategory})`,
    `Description: ${analysis.object.description}`,
    `Purpose: ${analysis.overview.purpose}`,
    `How It Works: ${analysis.overview.howItWorks}`,
    `Visible Components: ${analysis.visibleComponents
      .map((c) => `${c.name} — ${c.function}`)
      .join('; ')}`,
    `Condition Overview: ${analysis.conditionAssessment.overallCondition}`,
    focusedComponentName ? `Currently Selected Component: ${focusedComponentName}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const recentTurns = chatHistory.slice(-10).map((m) => ({
    type: 'user_input' as const,
    content: [
      {
        type: 'text' as const,
        text: `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`,
      },
    ],
  }));

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: `You are the contextual Ask AI assistant inside Reality Scanner AI.
You are helping the user understand a specific scanned object.
Context of the scanned object:
${contextSummary}

Guidelines:
- Answer directly, clearly, and practically in 2-5 concise sentences unless step-by-step inspection guidance is requested.
- Reference the object and selected component naturally.
- Distinguish visible observations from general technical knowledge.
- Provide safe, non-destructive inspection guidance; recommend a qualified professional for electrical, pressurized, structural, or automotive safety hazards.`,
      input: [
        ...recentTurns,
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text: focusedComponentName
                ? `[Regarding component: ${focusedComponentName}] ${trimmed}`
                : trimmed,
            },
          ],
        },
      ],
      store: false,
    }),
  );

  const reply = interaction.output_text?.trim();
  if (!reply) {
    throw new Error('No response returned from AI assistant.');
  }
  return reply;
}
