import { describe, expect, it } from 'vitest';
import { matchSlashCommand } from './slash-trigger';
import { canWritePage } from './workspace-tree';
import { parseToolbarMode } from './toolbar-mode';
describe('dynamic workspace rules', () => {
  it('opens slash commands after a space on a populated line', () => { expect(matchSlashCommand('Some writing /table')).toEqual({query:'table',length:6}); });
  it('opens slash commands at the start of a block', () => { expect(matchSlashCommand('/')).toEqual({query:'',length:1}); });
  it('does not treat a URL or word as a command', () => { expect(matchSlashCommand('https://example.com')).toBeNull(); expect(matchSlashCommand('text/table')).toBeNull(); });
  it('supports a configured trigger after whitespace', () => { expect(matchSlashCommand('A thought ;ai',';')).toEqual({query:'ai',length:3}); });
  it('viewers cannot write', () => { expect(canWritePage('viewer')).toBe(false); expect(canWritePage(null)).toBe(false); });
  it('owners and editors can write', () => { expect(canWritePage('owner')).toBe(true); expect(canWritePage('editor')).toBe(true); });
  it('uses dynamic tools unless docked was selected', () => { expect(parseToolbarMode(null)).toBe('dynamic'); expect(parseToolbarMode('docked')).toBe('docked'); });
});
