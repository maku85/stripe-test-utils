import { stripeScenario } from '../../src/scenarios/index.js';

describe('stripeScenario()', () => {
  describe('subscription.created_and_active', () => {
    it('returns 6 events in order', () => {
      const events = stripeScenario('subscription.created_and_active');
      expect(events).toHaveLength(6);
      expect(events.map((e) => e.type)).toEqual([
        'customer.created',
        'payment_method.attached',
        'customer.subscription.created',
        'invoice.created',
        'invoice.payment_succeeded',
        'customer.subscription.updated',
      ]);
    });

    it('all events share the same customer id', () => {
      const events = stripeScenario('subscription.created_and_active');

      const customerCreated = events[0]!;
      const pmAttached = events[1]! as unknown as { data: { object: { customer: string } } };
      const subCreated = events[2]! as unknown as { data: { object: { customer: string } } };
      const invoiceCreated = events[3]! as unknown as { data: { object: { customer: string } } };

      const customerId = (customerCreated as unknown as { data: { object: { id: string } } }).data
        .object.id;
      expect(customerId).toMatch(/^cus_/);
      expect(pmAttached.data.object.customer).toBe(customerId);
      expect(subCreated.data.object.customer).toBe(customerId);
      expect(invoiceCreated.data.object.customer).toBe(customerId);
    });

    it('subscription id is consistent between subscription and invoice events', () => {
      const events = stripeScenario('subscription.created_and_active');
      const subEvent = events[2]! as unknown as { data: { object: { id: string } } };
      const invoiceEvent = events[3]! as unknown as { data: { object: { subscription: string } } };
      expect(subEvent.data.object.id).toMatch(/^sub_/);
      expect(invoiceEvent.data.object.subscription).toBe(subEvent.data.object.id);
    });

    it('different calls produce independent id sets', () => {
      const a = stripeScenario('subscription.created_and_active');
      const b = stripeScenario('subscription.created_and_active');
      const cusA = (a[0]! as unknown as { data: { object: { id: string } } }).data.object.id;
      const cusB = (b[0]! as unknown as { data: { object: { id: string } } }).data.object.id;
      expect(cusA).not.toBe(cusB);
    });
  });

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

  it('throws for unknown scenario name', () => {
    expect(() =>
      stripeScenario('unknown.scenario' as Parameters<typeof stripeScenario>[0]),
    ).toThrow(/no scenario defined/);
  });
});
