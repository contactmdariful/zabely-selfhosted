import { describe, expect, it } from 'vitest';
import { bnNumber, bnTaka, toEnglishDigits } from './bnNumber';

describe('Bangla prices', () => {
  it('formats taka with Bangla digits and Bangladeshi grouping', () => {
    expect(bnTaka(2999)).toBe('৳২,৯৯৯');
    expect(bnTaka(4500)).toBe('৳৪,৫০০');
    expect(bnNumber(1501)).toBe('১,৫০১');
    expect(bnNumber(150000)).toBe('১,৫০,০০০');
    expect(bnNumber(33)).toBe('৩৩');
    expect(bnNumber(0)).toBe('০');
  });
  it('turns Bangla digits back into English', () => {
    expect(toEnglishDigits('০১৭১২৩৪৫৬৭৮')).toBe('01712345678');
  });
});
