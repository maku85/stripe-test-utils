import type Stripe from 'stripe';
import { stripeScenario } from '../../src/scenarios/index.js';

// Event sets and states are checked against real captures in captured.test.ts.
// These tests pin the cross-references and the timing that handlers rely on.

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

function find<T extends Stripe.Event>(
  events: Stripe.Event[],
  type: T['type'],
  pred: (e: T) => boolean = () => true,
): T[] {
  return events.filter((e): e is T => e.type === type && pred(e as T));
}

describe('subscription.created_and_active', () => {
  const events = stripeScenario('subscription.created_and_active');
  const sub = find<Stripe.CustomerSubscriptionCreatedEvent>(
    events,
    'customer.subscription.created',
  )[0]!.data.object;
  const invoice = find<Stripe.InvoicePaidEvent>(events, 'invoice.paid')[0]!.data.object;
  const pi = find<Stripe.PaymentIntentSucceededEvent>(events, 'payment_intent.succeeded')[0]!.data
    .object;

  it('links customer, subscription, invoice, payment intent, charge and invoice payment', () => {
    const customer = find<Stripe.CustomerCreatedEvent>(events, 'customer.created')[0]!.data.object;
    const charge = find<Stripe.ChargeSucceededEvent>(events, 'charge.succeeded')[0]!.data.object;
    const invoicePayment = find<Stripe.InvoicePaymentPaidEvent>(events, 'invoice_payment.paid')[0]!
      .data.object;

    expect(sub.customer).toBe(customer.id);
    expect(invoice.customer).toBe(customer.id);
    expect(invoice.parent?.subscription_details?.subscription).toBe(sub.id);
    expect(pi.payment_details?.order_reference).toBe(invoice.id);
    expect(charge.payment_intent).toBe(pi.id);
    expect(invoicePayment.invoice).toBe(invoice.id);
    expect(invoicePayment.payment.payment_intent).toBe(pi.id);
  });

  it('is incomplete until the first invoice is paid', () => {
    const updated = find<Stripe.CustomerSubscriptionUpdatedEvent>(
      events,
      'customer.subscription.updated',
    )[0]!;
    expect(sub.status).toBe('incomplete');
    expect(updated.data.object.status).toBe('active');
    expect(updated.data.previous_attributes).toEqual({ status: 'incomplete' });
    expect(invoice.billing_reason).toBe('subscription_create');
  });
});

describe('subscription.trial_to_paid', () => {
  const events = stripeScenario('subscription.trial_to_paid');
  const created = find<Stripe.CustomerSubscriptionCreatedEvent>(
    events,
    'customer.subscription.created',
  )[0]!.data.object;
  const trialEnd = created.trial_end!;
  const [trialInvoice, paidInvoice] = find<Stripe.InvoicePaidEvent>(events, 'invoice.paid');
  const updated = find<Stripe.CustomerSubscriptionUpdatedEvent>(
    events,
    'customer.subscription.updated',
  )[0]!;

  it('bills a paid $0 invoice when the trial starts', () => {
    expect(created.status).toBe('trialing');
    expect(trialInvoice!.data.object).toMatchObject({
      status: 'paid',
      amount_paid: 0,
      billing_reason: 'subscription_create',
    });
    expect(created.latest_invoice).toBe(trialInvoice!.data.object.id);
    // No money moves for the $0 invoice.
    expect(find(events, 'invoice_payment.paid')).toHaveLength(1);
  });

  it('sends trial_will_end 3 days before the trial ends', () => {
    const willEnd = find(events, 'customer.subscription.trial_will_end')[0]!;
    expect(willEnd.created).toBe(trialEnd - 3 * DAY);
  });

  it('turns active when the trial ends, one hour before the payment', () => {
    expect(updated.created).toBe(trialEnd);
    expect(updated.data.object.status).toBe('active');
    expect(updated.data.previous_attributes?.status).toBe('trialing');
    expect(paidInvoice!.created).toBe(trialEnd + HOUR);
  });

  it('bills the first paid invoice separately, for the trial period', () => {
    const inv = paidInvoice!.data.object;
    expect(inv.id).not.toBe(trialInvoice!.data.object.id);
    expect(inv).toMatchObject({
      amount_paid: 1000,
      billing_reason: 'subscription_cycle',
      period_start: created.trial_start,
      period_end: trialEnd,
    });
    expect(updated.data.object.latest_invoice).toBe(inv.id);
    expect(updated.data.object.items.data[0]!.current_period_start).toBe(trialEnd);
  });
});

describe('subscription.renewal_failed', () => {
  const events = stripeScenario('subscription.renewal_failed');
  const failures = find<Stripe.InvoicePaymentFailedEvent>(events, 'invoice.payment_failed');

  it('moves the subscription from active to past_due', () => {
    const pastDue = find<Stripe.CustomerSubscriptionUpdatedEvent>(
      events,
      'customer.subscription.updated',
      (e) => e.data.object.status === 'past_due',
    );
    expect(pastDue).toHaveLength(1);
    expect(pastDue[0]!.data.previous_attributes).toEqual({ status: 'active' });
  });

  it('retries the same payment intent with a new charge', () => {
    const pis = find<Stripe.PaymentIntentPaymentFailedEvent>(
      events,
      'payment_intent.payment_failed',
    );
    const charges = find<Stripe.ChargeFailedEvent>(events, 'charge.failed');
    expect(new Set(pis.map((e) => e.data.object.id)).size).toBe(1);
    expect(new Set(charges.map((e) => e.data.object.id)).size).toBe(2);
    for (const c of charges) expect(c.data.object.payment_intent).toBe(pis[0]!.data.object.id);
  });

  it('counts attempts and schedules the next retry on the same invoice', () => {
    expect(failures.map((e) => e.data.object.attempt_count)).toEqual([1, 2]);
    expect(new Set(failures.map((e) => e.data.object.id)).size).toBe(1);
    const [first, second] = failures;
    expect(first!.data.object.next_payment_attempt).toBe(second!.created);
    expect(second!.data.object.next_payment_attempt).toBeGreaterThan(second!.created);
  });
});
