/** Commands can begin a block or follow whitespace, never inside a word or URL. */
export function matchSlashCommand(before: string, trigger = "/") {
  const index = before.lastIndexOf(trigger);
  if (index < 0 || (index > 0 && !/\s/.test(before.charAt(index - 1)))) return null;
  const query = before.slice(index + trigger.length);
  if (!/^[\w-]*$/.test(query)) return null;
  return { query, length: trigger.length + query.length };
}
