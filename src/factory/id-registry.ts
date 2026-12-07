const PREFIXES = {
  customer: 'cus_',
  payment_intent: 'pi_',
  subscription: 'sub_',
  invoice: 'in_',
  invoice_payment: 'inpay_',
  charge: 'ch_',
  payment_method: 'pm_',
  checkout_session: 'cs_',
  event: 'evt_',
  product: 'prod_',
  price: 'price_',
  dispute: 'dp_',
} as const;

export type IdKey = keyof typeof PREFIXES;

const SUFFIX_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const SUFFIX_LENGTH = 14;

function randomSuffix(): string {
  let result = '';
  for (let i = 0; i < SUFFIX_LENGTH; i++) {
    result += SUFFIX_CHARS[Math.floor(Math.random() * SUFFIX_CHARS.length)];
  }
  return result;
}

export class IdRegistry {
  private readonly store = new Map<string, string>();

  get(key: IdKey): string {
    const existing = this.store.get(key);
    if (existing !== undefined) return existing;
    return this.generate(key);
  }

  fresh(key: IdKey): string {
    const id = this.generate(key, true);
    return id;
  }

  private generate(key: IdKey, forceNew = false): string {
    if (!forceNew) {
      const existing = this.store.get(key);
      if (existing !== undefined) return existing;
    }
    const id = PREFIXES[key] + randomSuffix();
    this.store.set(key, id);
    return id;
  }

  snapshot(): Record<string, string> {
    return Object.fromEntries(this.store);
  }
}
