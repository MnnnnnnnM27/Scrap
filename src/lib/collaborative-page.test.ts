import { beforeEach, expect, it, vi } from 'vitest';
import type { ScrapDocument } from './scrap-types';

const auth = vi.hoisted(() => ({ getUser: vi.fn(), getSession: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth } }));
import { preparePage } from './collaborative-page';

beforeEach(() => {
  vi.clearAllMocks();
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  } });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: false } });
});

it('reopens an owned page offline using the cached signed-in account without a network auth request', async () => {
  auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'account-a' } } } });
  const doc: ScrapDocument = {
    id: 'page-a', user_id: 'account-a', kind: 'page', title: 'Offline page',
    content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Saved offline' }] }] },
    plain_text: 'Saved offline', created_at: '', updated_at: '', deleted_at: null,
  };
  const session = await preparePage(doc);
  expect(session.account).toBe('account-a');
  expect(session.role).toBe('owner');
  expect(session.key).toBe('scrap.y.account-a.page-a');
  expect(auth.getUser).not.toHaveBeenCalled();
  expect(session.ydoc.getXmlFragment('default').toString()).toContain('Saved offline');
  session.ydoc.destroy();
});

it('does not open an offline page without a cached signed-in session', async () => {
  auth.getSession.mockResolvedValue({ data: { session: null } });
  const doc: ScrapDocument = { id: 'page-a', user_id: 'account-a', kind: 'page', title: '', content: { type: 'doc' }, plain_text: '', created_at: '', updated_at: '', deleted_at: null };
  await expect(preparePage(doc)).rejects.toThrow('Sign in to open this page');
});