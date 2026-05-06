import { stripeMatchers } from './matchers.js';

export type { stripeMatchers };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace jest {
    interface Matchers<R> {
      toBeStripeEvent(type: import('stripe').Stripe.Event.Type): R;
      toHaveStripeAmount(amount: number): R;
      toHaveStripeCurrency(currency: string): R;
      toHaveStripeCustomer(customerId: string): R;
      toHaveStripeMetadata(expectedSubset: Record<string, string>): R;
    }
  }
}

export function setupStripeMatchers(): void {
  expect.extend(stripeMatchers);
}
