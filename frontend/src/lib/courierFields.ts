/** What each courier's settings form asks for (labels follow the courier's own panel wording). */
export interface CourierExtraField {
  key: string;
  label: string;
  placeholder?: string;
  secret?: boolean;
  help?: string;
}

export interface CourierFieldSpec {
  keyLabel: string;
  secretLabel: string | null;
  sandbox: boolean;
  extra: CourierExtraField[];
}

export const COURIER_FIELDS: Record<string, CourierFieldSpec> = {
  steadfast: { keyLabel: 'API Key', secretLabel: 'Secret Key', sandbox: false, extra: [] },
  pathao: {
    keyLabel: 'Client ID',
    secretLabel: 'Client Secret',
    sandbox: true,
    extra: [
      { key: 'username', label: 'Username (Pathao login email)', placeholder: 'you@example.com' },
      { key: 'password', label: 'Password', secret: true },
      { key: 'store_id', label: 'Store ID', placeholder: 'খালি রাখলে ডিফল্ট Store ব্যবহার হবে', help: 'Test Connection চাপলে আপনার Store গুলো দেখা যাবে' },
      { key: 'webhook_secret', label: 'Webhook Secret', secret: true, help: 'Pathao-তে Webhook বানানোর সময় যে Secret দেবেন সেটাই এখানে দিন' },
    ],
  },
  redx: {
    keyLabel: 'Access Token',
    secretLabel: null,
    sandbox: true,
    extra: [
      { key: 'pickup_store_id', label: 'Pickup Store ID', placeholder: 'RedX panel → Pickup Stores' },
      { key: 'default_area_id', label: 'Default Area ID', placeholder: 'ঠিকানা থেকে এরিয়া না মিললে এটা যাবে' },
      { key: 'default_area_name', label: 'Default Area Name', placeholder: 'Dhaka' },
    ],
  },
  ecourier: {
    keyLabel: 'API Key',
    secretLabel: 'API Secret',
    sandbox: true,
    extra: [
      { key: 'user_id', label: 'User ID' },
      { key: 'package_code', label: 'Package Code', placeholder: 'eCourier package code' },
      { key: 'default_city', label: 'Default City', placeholder: 'Dhaka' },
      { key: 'default_thana', label: 'Default Thana' },
      { key: 'default_area', label: 'Default Area' },
      { key: 'default_zip', label: 'Default Zip', placeholder: '1216' },
    ],
  },
};

const hook = (help?: string): CourierExtraField => ({
  key: 'webhook_secret', label: 'Webhook Secret', secret: true,
  help: help ?? 'নিজে একটা বানান (Generate চাপুন) আর কুরিয়ারের Webhook পেজে একই Secret দিন',
});

COURIER_FIELDS.redx.extra.push(hook());
COURIER_FIELDS.carrybee = {
  keyLabel: 'Client ID',
  secretLabel: 'Client Secret',
  sandbox: true,
  extra: [
    { key: 'client_context', label: 'Client Context' },
    { key: 'store_id', label: 'Store ID' },
    hook('Carrybee → Webhook Integration-এ একই Secret দিন'),
  ],
};
COURIER_FIELDS.paperfly = {
  keyLabel: 'Paperfly Key',
  secretLabel: null,
  sandbox: false,
  extra: [
    { key: 'username', label: 'Username (login)' },
    { key: 'password', label: 'Password', secret: true },
    hook('Paperfly → Developer Guide → Webhooks-এ একই Secret দিন'),
  ],
};

/** Couriers we show as cards, whether or not a row exists yet. `booking: false` = settings and webhook secret only for now. */
export const COURIER_CATALOG: { code: string; name: string; description: string; booking: boolean }[] = [
  { code: 'steadfast', name: 'Steadfast', description: 'Nationwide coverage', booking: true },
  { code: 'pathao', name: 'Pathao', description: 'Pathao Courier Merchant API', booking: true },
  { code: 'redx', name: 'RedX', description: 'Reliable delivery service', booking: true },
  { code: 'ecourier', name: 'eCourier', description: 'Nationwide coverage', booking: true },
  { code: 'carrybee', name: 'Carrybee', description: 'Carrybee courier', booking: false },
  { code: 'paperfly', name: 'Paperfly', description: 'Paperfly courier', booking: false },
];

export function randomSecret(): string {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const specFor = (code: string): CourierFieldSpec =>
  COURIER_FIELDS[code.toLowerCase()] ?? { keyLabel: 'API Key', secretLabel: 'API Secret', sandbox: false, extra: [] };

/** Keep only filled-in values; the backend reads this JSON as the courier's extra settings. */
export function buildCourierConfig(values: Record<string, string>, sandbox: boolean): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const [k, v] of Object.entries(values)) {
    const t = v.trim();
    if (t) out[k] = t;
  }
  if (sandbox) out.sandbox = true;
  return out;
}

export function parseCourierConfig(raw: unknown): { values: Record<string, string>; sandbox: boolean } {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      obj = null;
    }
  }
  const values: Record<string, string> = {};
  let sandbox = false;
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (k === 'sandbox') sandbox = v === true || v === 'true' || v === 1;
      else if (typeof v === 'string' || typeof v === 'number') values[k] = String(v);
    }
  }
  return { values, sandbox };
}
