import type Stripe from 'stripe';

type MatcherResult = { pass: boolean; message: () => string };

function getObject(received: unknown): Record<string, unknown> | null {
  if (
    typeof received !== 'object' ||
    received === null ||
    (received as Record<string, unknown>).object !== 'event'
  ) {
    return null;
  }
  const data = (received as Record<string, unknown>).data;
  if (typeof data !== 'object' || data === null) return null;
  const obj = (data as Record<string, unknown>).object;
  if (typeof obj !== 'object' || obj === null) return null;
  return obj as Record<string, unknown>;
}

export const stripeMatchers = {
  toBeStripeEvent(received: unknown, expectedType: Stripe.Event.Type): MatcherResult {
    const isEvent =
      typeof received === 'object' &&
      received !== null &&
      (received as Record<string, unknown>).object === 'event';

    const receivedType = isEvent ? (received as Record<string, unknown>).type : undefined;

    const pass = isEvent && receivedType === expectedType;

    return {
      pass,
      message: () =>
        pass
          ? `Expected value NOT to be a Stripe event of type "${expectedType}"`
          : `Expected a Stripe event of type "${expectedType}", received: ${
              isEvent ? `"${String(receivedType)}"` : String(received)
            }`,
    };
  },

  toHaveStripeAmount(received: unknown, expectedAmount: number): MatcherResult {
    const obj = getObject(received);
    const receivedAmount = obj?.amount;
    const pass = receivedAmount === expectedAmount;

    return {
      pass,
      message: () =>
        pass
          ? `Expected event NOT to have amount ${expectedAmount}`
          : `Expected event to have amount ${expectedAmount}, received: ${String(receivedAmount)}`,
    };
  },

  toHaveStripeCurrency(received: unknown, expectedCurrency: string): MatcherResult {
    const obj = getObject(received);
    const receivedCurrency = obj?.currency;
    const pass =
      typeof receivedCurrency === 'string' &&
      receivedCurrency.toLowerCase() === expectedCurrency.toLowerCase();

    return {
      pass,
      message: () =>
        pass
          ? `Expected event NOT to have currency "${expectedCurrency}"`
          : `Expected event to have currency "${expectedCurrency}", received: "${String(receivedCurrency)}"`,
    };
  },

  toHaveStripeCustomer(received: unknown, expectedCustomerId: string): MatcherResult {
    const obj = getObject(received);
    const raw = obj?.customer;
    // customer may be a string id or an expanded Customer object
    const receivedId =
      typeof raw === 'string'
        ? raw
        : typeof raw === 'object' && raw !== null
          ? (raw as Record<string, unknown>).id
          : undefined;

    const pass = receivedId === expectedCustomerId;

    return {
      pass,
      message: () =>
        pass
          ? `Expected event NOT to have customer "${expectedCustomerId}"`
          : `Expected event to have customer "${expectedCustomerId}", received: "${String(receivedId)}"`,
    };
  },

  toHaveStripeMetadata(received: unknown, expectedSubset: Record<string, string>): MatcherResult {
    const obj = getObject(received);
    const metadata = obj?.metadata;

    if (typeof metadata !== 'object' || metadata === null) {
      return {
        pass: false,
        message: () =>
          `Expected event to have metadata, but data.object.metadata is ${String(metadata)}`,
      };
    }

    const meta = metadata as Record<string, unknown>;
    const mismatches: string[] = [];

    for (const [key, expectedValue] of Object.entries(expectedSubset)) {
      if (meta[key] !== expectedValue) {
        mismatches.push(`  "${key}": expected "${expectedValue}", received "${String(meta[key])}"`);
      }
    }

    const pass = mismatches.length === 0;

    return {
      pass,
      message: () =>
        pass
          ? `Expected event NOT to have metadata ${JSON.stringify(expectedSubset)}`
          : `Expected event metadata to include:\n${mismatches.join('\n')}`,
    };
  },
};
