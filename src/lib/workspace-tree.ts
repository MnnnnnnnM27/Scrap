import type { ScrapDocument } from './scrap-types';
export function pageAncestors(doc: ScrapDocument, docs: ScrapDocument[]) {
  const ancestors: ScrapDocument[] = []; const seen = new Set([doc.id]); let parent = doc.parent_id;
  while (parent && !seen.has(parent)) { seen.add(parent); const item = docs.find(d => d.id === parent); if (!item) break; ancestors.unshift(item); parent = item.parent_id; }
  return ancestors;
}
export function canWritePage(role: string | null) { return role === 'owner' || role === 'editor'; }
