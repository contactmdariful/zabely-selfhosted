import { describe, expect, it } from 'vitest';
import { buildCourierConfig, parseCourierConfig, specFor } from './courierFields';

describe('courierFields', () => {
  it('asks Pathao for the four login values and a sandbox switch', () => {
    const s = specFor('Pathao');
    expect(s.keyLabel).toBe('Client ID');
    expect(s.sandbox).toBe(true);
    expect(s.extra.map((f) => f.key)).toEqual(expect.arrayContaining(['username', 'password', 'store_id', 'webhook_secret']));
  });

  it('RedX has no secret and eCourier needs a user id', () => {
    expect(specFor('redx').secretLabel).toBeNull();
    expect(specFor('ecourier').extra.map((f) => f.key)).toContain('user_id');
  });

  it('unknown couriers keep the plain key/secret form', () => {
    expect(specFor('custom-x')).toMatchObject({ keyLabel: 'API Key', secretLabel: 'API Secret', extra: [] });
  });

  it('builds config without blanks and round-trips it', () => {
    const cfg = buildCourierConfig({ username: ' a@b.com ', password: '', store_id: '12' }, true);
    expect(cfg).toEqual({ username: 'a@b.com', store_id: '12', sandbox: true });
    expect(parseCourierConfig(JSON.stringify(cfg))).toEqual({ values: { username: 'a@b.com', store_id: '12' }, sandbox: true });
    expect(parseCourierConfig(null)).toEqual({ values: {}, sandbox: false });
  });
});
