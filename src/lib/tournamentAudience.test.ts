import { describe, expect, it } from 'vitest';
import { CHAT_COOLDOWN_MS, moderateChat } from './tournamentAudience';
describe('Audience chat safety', () => {
  it('sets the approved three-second chat cooldown', () => expect(CHAT_COOLDOWN_MS).toBe(3000));
  it('allows normal student conversation', () => expect(moderateChat('  Great   answer! ')).toBe('Great answer!'));
  it('rejects links, profanity and repeated-character spam', () => {
    expect(() => moderateChat('Visit https://example.com')).toThrow('respectful');
    expect(() => moderateChat('shit')).toThrow('respectful');
    expect(() => moderateChat('aaaaaaaaaaaa')).toThrow('spam');
  });
});