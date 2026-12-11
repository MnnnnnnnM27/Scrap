import { expect, it } from 'vitest';
import { sentenceCompletion } from './completion';
it('rejects a one-word suggestion', () => { expect(sentenceCompletion('straight')).toBe(''); });
it('keeps a complete thought of at least twelve words', () => { const text='The next chapter explores how these ideas connect with our everyday experiences and choices.'; expect(sentenceCompletion(text)).toBe(text); });
it('removes an unfinished trailing thought', () => { expect(sentenceCompletion('The next chapter explores how these ideas connect with our everyday experiences and choices. Then we')).toBe('The next chapter explores how these ideas connect with our everyday experiences and choices.'); });
