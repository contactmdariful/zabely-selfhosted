import { describe, expect, it } from 'vitest';
import { TEMPLATES, BLANK, contentFromTemplate } from './landingTemplates';
import { videoSrc } from '@/components/landing/LandingRenderer';

describe('landing templates', () => {
  it('has ten different templates, each ending with the locked order block', () => {
    expect(TEMPLATES).toHaveLength(10);
    expect(new Set(TEMPLATES.map((t) => t.key)).size).toBe(10);
    expect(new Set(TEMPLATES.map((t) => t.theme.accent)).size).toBeGreaterThanOrEqual(9);
    for (const t of TEMPLATES) {
      const c = contentFromTemplate(t);
      expect(c.blocks.at(-1)?.type).toBe('checkout');
      expect(c.blocks.filter((b) => b.type === 'checkout')).toHaveLength(1);
      expect(c.blocks.some((b) => b.type === 'hero')).toBe(true);
    }
  });
  it('gives every block its own id when a template is used twice, and a blank page still gets the order block', () => {
    const a = contentFromTemplate(TEMPLATES[0]); const b = contentFromTemplate(TEMPLATES[0]);
    expect(a.blocks.map((x) => x.id).some((id) => b.blocks.some((y) => y.id === id))).toBe(false);
    expect(contentFromTemplate(BLANK).blocks.map((x) => x.type)).toEqual(['checkout']);
  });
});

describe('video links', () => {
  it('accepts YouTube, Vimeo and plain files, rejects anything else', () => {
    expect(videoSrc('https://youtu.be/dQw4w9WgXcQ')?.src).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(videoSrc('https://vimeo.com/123456')?.kind).toBe('iframe');
    expect(videoSrc('https://x.com/a.mp4')?.kind).toBe('file');
    expect(videoSrc('javascript:alert(1)')).toBeNull();
    expect(videoSrc('')).toBeNull();
  });
});
