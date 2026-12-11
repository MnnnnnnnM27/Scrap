import { streamChatCompletion } from '@lovable.dev/ai-gateway';
/** Consume native text deltas once; keep Gemini and the existing short-output budget. */
export async function geminiText(system: string, prompt: string, maxTokens?: number) {
  const stream = await streamChatCompletion({
    model: 'google/gemini-3.8-flash',
    messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
    ...(maxTokens ? { max_tokens: maxTokens, reasoning_effort: 'none' as const } : {}),
  });
  let text = '';
  for await (const event of stream) {
    if ('choices' in event) for (const choice of event.choices) text += choice.delta.content ?? '';
  }
  return text;
}
