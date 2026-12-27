import { describe, expect, it } from 'vitest';
import { validFrom, validTo } from './redirects';

describe('redirect address checks', () => {
  it('accepts product and landing-page links, in any typed form', () => {
    expect(validFrom('/product/old-stool')).toBe('/product/old-stool');
    expect(validFrom('https://zabely.com/product/old-stool/?utm=1')).toBe('/product/old-stool');
    expect(validFrom('lp/summer')).toBe('/lp/summer');
  });
  it('refuses addresses the server never answers', () => {
    expect(validFrom('/about')).toBeNull();
    expect(validFrom('/product/')).toBeNull();
    expect(validFrom('/product/a/b')).toBeNull();
  });
  it('allows a page of this site or a full link as the target, nothing else', () => {
    expect(validTo('/product/new')).toBe(true);
    expect(validTo('https://example.com/shop')).toBe(true);
    expect(validTo('//evil.example')).toBe(false);
    expect(validTo('javascript:alert(1)')).toBe(false);
    expect(validTo('')).toBe(false);
  });
});
