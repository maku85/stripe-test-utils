import { stripeEvent } from '../../src/factory/event-factory.js';
import { setupStripeMatchers } from '../../src/matchers/index.js';

setupStripeMatchers();

describe('toBeStripeEvent', () => {
  it('passes for matching event type', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(event).toBeStripeEvent('payment_intent.succeeded');
  });

  it('fails for wrong event type', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(event).not.toBeStripeEvent('payment_intent.payment_failed');
  });

  it('fails for non-event objects', () => {
    expect({ type: 'payment_intent.succeeded' }).not.toBeStripeEvent('payment_intent.succeeded');
  });

  it('has a readable failure message', () => {
    const event = stripeEvent('payment_intent.succeeded');
    const _matcher = expect(event) as unknown as { toBeStripeEvent: (t: string) => void };
    expect(() =>
      expect(event).toBeStripeEvent(
        'payment_intent.payment_failed' as import('stripe').Stripe.Event.Type,
      ),
    ).toThrow(/Expected a Stripe event of type "payment_intent.payment_failed"/);
  });
});

describe('toHaveStripeAmount', () => {
  it('passes for matching amount', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(event).toHaveStripeAmount(1000);
  });

  it('passes after override', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { amount: 9900 } },
    });
    expect(event).toHaveStripeAmount(9900);
  });

  it('fails for wrong amount', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(event).not.toHaveStripeAmount(5000);
  });

  it('has a readable failure message', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(() => expect(event).toHaveStripeAmount(9999)).toThrow(
      /Expected event to have amount 9999, received: 1000/,
    );
  });
});

describe('toHaveStripeCurrency', () => {
  it('passes for matching currency', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(event).toHaveStripeCurrency('usd');
  });

  it('is case-insensitive', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(event).toHaveStripeCurrency('USD');
  });

  it('passes after currency override', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { currency: 'eur' } },
    });
    expect(event).toHaveStripeCurrency('eur');
  });

  it('fails for wrong currency', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(event).not.toHaveStripeCurrency('gbp');
  });
});

describe('toHaveStripeCustomer', () => {
  it('passes when customer matches as string id', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { customer: 'cus_test_fixed' } },
    });
    expect(event).toHaveStripeCustomer('cus_test_fixed');
  });

  it('passes when customer is an expanded object', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: {
        object: {
          customer: { id: 'cus_expanded', object: 'customer' } as import('stripe').Stripe.Customer,
        },
      },
    });
    expect(event).toHaveStripeCustomer('cus_expanded');
  });

  it('fails for wrong customer id', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { customer: 'cus_abc' } },
    });
    expect(event).not.toHaveStripeCustomer('cus_xyz');
  });
});

describe('toHaveStripeMetadata', () => {
  it('passes when metadata contains the expected subset', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { metadata: { orderId: '42', userId: 'u_1' } } },
    });
    expect(event).toHaveStripeMetadata({ orderId: '42' });
  });

  it('passes for exact metadata match', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { metadata: { orderId: '42' } } },
    });
    expect(event).toHaveStripeMetadata({ orderId: '42' });
  });

  it('fails when a key is missing', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { metadata: {} } },
    });
    expect(event).not.toHaveStripeMetadata({ orderId: '42' });
  });

  it('fails when a value does not match', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { metadata: { orderId: '99' } } },
    });
    expect(event).not.toHaveStripeMetadata({ orderId: '42' });
  });

  it('has a readable failure message', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { metadata: { orderId: '99' } } },
    });
    expect(() => expect(event).toHaveStripeMetadata({ orderId: '42' })).toThrow(
      /"orderId": expected "42", received "99"/,
    );
  });
});
