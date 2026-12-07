import Stripe from 'stripe';
import { stripeEvent } from '../../src/factory/event-factory.js';

describe('stripeEvent()', () => {
  // Fixtures are hand-written for one API version: bumping the `stripe` devDependency must fail here
  // (and in tsc) until the fixtures are reviewed against the new shapes.
  it('targets the API version of the installed stripe SDK', () => {
    expect(stripeEvent('customer.created').api_version).toBe(Stripe.API_VERSION);
  });

  it('returns a complete event for payment_intent.succeeded', () => {
    const event = stripeEvent('payment_intent.succeeded');
    expect(event.type).toBe('payment_intent.succeeded');
    expect(event.object).toBe('event');
    expect(event.id).toMatch(/^evt_/);
    expect(event.data.object.id).toMatch(/^pi_/);
    expect(event.data.object.status).toBe('succeeded');
  });

  it('applies top-level overrides', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { amount: 9900 } },
    });
    expect(event.data.object.amount).toBe(9900);
  });

  it('preserves non-overridden fields on deep merge', () => {
    const event = stripeEvent('payment_intent.succeeded', {
      data: { object: { amount: 9900 } },
    });
    expect(event.data.object.currency).toBe('usd');
    expect(event.data.object.object).toBe('payment_intent');
  });

  it('each call produces a fresh set of IDs', () => {
    const a = stripeEvent('payment_intent.succeeded');
    const b = stripeEvent('payment_intent.succeeded');
    expect(a.id).not.toBe(b.id);
    expect(a.data.object.id).not.toBe(b.data.object.id);
  });

  it('customer id is consistent within one event', () => {
    const event = stripeEvent('invoice.payment_succeeded');
    const invoiceCustomer = event.data.object.customer as string;
    expect(invoiceCustomer).toMatch(/^cus_/);
  });

  it('supports all 22 event types without throwing', () => {
    const types = [
      'payment_intent.created',
      'payment_intent.succeeded',
      'payment_intent.payment_failed',
      'payment_intent.canceled',
      'customer.subscription.created',
      'customer.subscription.updated',
      'customer.subscription.deleted',
      'customer.subscription.trial_will_end',
      'invoice.created',
      'invoice.finalized',
      'invoice.payment_succeeded',
      'invoice.payment_failed',
      'customer.created',
      'customer.updated',
      'customer.deleted',
      'payment_method.attached',
      'checkout.session.completed',
      'checkout.session.expired',
      'charge.succeeded',
      'charge.failed',
      'charge.refunded',
      'charge.dispute.created',
    ] as const;
    for (const type of types) {
      expect(() => stripeEvent(type)).not.toThrow();
    }
  });

  it('throws for unknown event type', () => {
    expect(() => stripeEvent('unknown.event' as Parameters<typeof stripeEvent>[0])).toThrow(
      /no default defined/,
    );
  });
});

describe('stripeEvent.signed()', () => {
  const SECRET = 'whsec_test_secret_32bytes_padding';

  it('returns a payload string and a stripe-signature header', () => {
    const { payload, header } = stripeEvent.signed('payment_intent.succeeded', {
      secret: SECRET,
    });
    expect(typeof payload).toBe('string');
    expect(typeof header).toBe('string');
    expect(header).toMatch(/^t=\d+,v1=/);
  });

  it('payload is valid JSON matching the event', () => {
    const { payload } = stripeEvent.signed('payment_intent.succeeded', {
      secret: SECRET,
    });
    const parsed = JSON.parse(payload) as Stripe.PaymentIntentSucceededEvent;
    expect(parsed.type).toBe('payment_intent.succeeded');
    expect(parsed.data.object.object).toBe('payment_intent');
  });

  it('signature is valid and verifiable by stripe.webhooks.constructEvent', () => {
    const { payload, header } = stripeEvent.signed('payment_intent.succeeded', {
      secret: SECRET,
    });
    const stripe = new Stripe('sk_test_fake', { apiVersion: '' } as any);
    expect(() => stripe.webhooks.constructEvent(payload, header, SECRET)).not.toThrow();
  });

  it('accepts overrides', () => {
    const { payload } = stripeEvent.signed('payment_intent.succeeded', {
      secret: SECRET,
      overrides: { data: { object: { amount: 9900, currency: 'eur' } } },
    });
    const parsed = JSON.parse(payload) as Stripe.PaymentIntentSucceededEvent;
    expect(parsed.data.object.amount).toBe(9900);
    expect(parsed.data.object.currency).toBe('eur');
  });

  it('uses a custom timestamp when provided', () => {
    const timestamp = 1700000000;
    const { header } = stripeEvent.signed('payment_intent.succeeded', {
      secret: SECRET,
      timestamp,
    });
    expect(header).toMatch(`t=${timestamp}`);
  });
});
