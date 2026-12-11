/** Do not show single-word or cut-off continuations as full-sentence suggestions. */
export function sentenceCompletion(text: string): string {
  const clean = text.replace(/^["'\s]+|["']+$/g, '').trim();
  const end = Math.max(clean.lastIndexOf('.'), clean.lastIndexOf('!'), clean.lastIndexOf('?'));
  if (end < 0) return '';
  const sentence = clean.slice(0, end + 1);
  return sentence.split(/\s+/).length >= 12 ? sentence.slice(0, 600) : '';
}
