import { stripeScenario } from '../../src/scenarios/index.js';

describe('stripeScenario()', () => {
  describe('payment.failed_then_succeeded', () => {
    it('returns 4 events in order', () => {
      const events = stripeScenario('payment.failed_then_succeeded');
      expect(events).toHaveLength(4);
      expect(events.map((e) => e.type)).toEqual([
        'payment_intent.created',
        'payment_intent.payment_failed',
        'payment_intent.created',
        'payment_intent.succeeded',
      ]);
    });

    it('the two payment intents have different ids', () => {
      const events = stripeScenario('payment.failed_then_succeeded');
      const pi1 = (events[0]! as unknown as { data: { object: { id: string } } }).data.object.id;
      const pi3 = (events[2]! as unknown as { data: { object: { id: string } } }).data.object.id;
      expect(pi1).toMatch(/^pi_/);
      expect(pi3).toMatch(/^pi_/);
      expect(pi1).not.toBe(pi3);
    });

    it('both payment intents share the same customer', () => {
      const events = stripeScenario('payment.failed_then_succeeded');
      const cus1 = (events[0]! as unknown as { data: { object: { customer: string } } }).data.object
        .customer;
      const cus3 = (events[2]! as unknown as { data: { object: { customer: string } } }).data.object
        .customer;
      expect(cus1).toMatch(/^cus_/);
      expect(cus1).toBe(cus3);
    });

    it('failed event has status requires_payment_method', () => {
      const events = stripeScenario('payment.failed_then_succeeded');
      const failed = events[1]! as unknown as { data: { object: { status: string } } };
      expect(failed.data.object.status).toBe('requires_payment_method');
    });

    it('succeeded event has status succeeded', () => {
      const events = stripeScenario('payment.failed_then_succeeded');
      const succeeded = events[3]! as unknown as { data: { object: { status: string } } };
      expect(succeeded.data.object.status).toBe('succeeded');
    });
  });

  describe('checkout.completed_with_subscription', () => {
    it('returns 3 events in order', () => {
      const events = stripeScenario('checkout.completed_with_subscription');
      expect(events).toHaveLength(3);
      expect(events.map((e) => e.type)).toEqual([
        'customer.created',
        'customer.subscription.created',
        'checkout.session.completed',
      ]);
    });

    it('checkout session references the same customer and subscription', () => {
      const events = stripeScenario('checkout.completed_with_subscription');
      const customerId = (events[0]! as unknown as { data: { object: { id: string } } }).data.object
        .id;
      const subscriptionId = (events[1]! as unknown as { data: { object: { id: string } } }).data
        .object.id;
      const session = events[2]! as unknown as {
        data: { object: { customer: string; subscription: string } };
      };

      expect(session.data.object.customer).toBe(customerId);
      expect(session.data.object.subscription).toBe(subscriptionId);
    });
  });

  it.each([
    'subscription.created_and_active',
    'subscription.trial_to_paid',
    'subscription.renewal_failed',
    'payment.failed_then_succeeded',
    'checkout.completed_with_subscription',
  ] as const)('%s gives every event its own id (handlers dedupe on event.id)', (name) => {
    const events = stripeScenario(name);
    expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
  });

  it('throws for unknown scenario name', () => {
    expect(() =>
      stripeScenario('unknown.scenario' as Parameters<typeof stripeScenario>[0]),
    ).toThrow(/no scenario defined/);
  });
});
