import type Stripe from 'stripe';
import { CREATED } from '../factory/defaults/event-base.js';
import { buildEventWithRegistry, type SupportedEventType } from '../factory/event-factory.js';
import { IdRegistry } from '../factory/id-registry.js';

// Event sets and object states below mirror sequences captured from Stripe test mode (API 2026-11-18.endive).
// Stripe sends events of one burst in no guaranteed order; the order here is the lifecycle order.

const HOUR = 60 * 60;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;

type InvoiceStage = 'draft' | 'open' | 'paid';

interface InvoiceSpec {
  amount: number;
  reason: Stripe.Invoice.BillingReason;
  created: number;
  periodStart: number;
  periodEnd: number;
}

function setInvoice(
  inv: Stripe.Invoice,
  stage: InvoiceStage,
  spec: InvoiceSpec,
  extra: { attemptCount?: number; nextPaymentAttempt?: number | null; paidAt?: number } = {},
): void {
  const paid = stage === 'paid';
  const attemptCount = extra.attemptCount ?? (paid && spec.amount > 0 ? 1 : 0);
  Object.assign(inv, {
    status: stage,
    billing_reason: spec.reason,
    created: spec.created,
    period_start: spec.periodStart,
    period_end: spec.periodEnd,
    amount_due: spec.amount,
    subtotal: spec.amount,
    total: spec.amount,
    amount_paid: paid ? spec.amount : 0,
    amount_remaining: paid ? 0 : spec.amount,
    attempt_count: attemptCount,
    attempted: paid || attemptCount > 0,
    next_payment_attempt: extra.nextPaymentAttempt ?? null,
    status_transitions: {
      finalized_at: stage === 'draft' ? null : spec.created,
      marked_uncollectible_at: null,
      paid_at: paid ? (extra.paidAt ?? spec.created) : null,
      voided_at: null,
    },
  } satisfies Partial<Stripe.Invoice>);
}

function setSubscription(
  sub: Stripe.Subscription,
  status: Stripe.Subscription.Status,
  periodStart: number,
  periodEnd: number,
): void {
  sub.status = status;
  for (const item of sub.items.data) {
    item.current_period_start = periodStart;
    item.current_period_end = periodEnd;
  }
}

/** Builds scenario events from one registry, stamping each with the time Stripe would send it. */
function scenarioBuilder() {
  const ids = new IdRegistry();
  const ev = <T extends SupportedEventType>(type: T, created = CREATED) => {
    const event = buildEventWithRegistry(type, ids);
    event.created = created;
    return event;
  };
  // In API versions since basil the PaymentIntent links back to its invoice only through payment_details,
  // which Stripe fills in after payment_intent.created.
  const forInvoice = (pi: Stripe.PaymentIntent, created: number) => {
    pi.created = created;
    pi.payment_details = { customer_reference: null, order_reference: ids.get('invoice') };
  };
  return { ids, ev, forInvoice };
}

// payment_behavior: 'default_incomplete': the first invoice is finalized right away, the subscription is
// incomplete until that invoice is paid.
export function subscriptionCreatedAndActive(): Stripe.Event[] {
  const { ev, forInvoice } = scenarioBuilder();
  const T = CREATED;
  const first: InvoiceSpec = {
    amount: 1000,
    reason: 'subscription_create',
    created: T,
    periodStart: T,
    periodEnd: T,
  };

  const customerCreated = ev('customer.created');
  const paymentMethodAttached = ev('payment_method.attached');

  const invoiceCreated = ev('invoice.created');
  setInvoice(invoiceCreated.data.object, 'open', first);
  const invoiceFinalized = ev('invoice.finalized');
  setInvoice(invoiceFinalized.data.object, 'open', first);

  const subscriptionCreated = ev('customer.subscription.created');
  setSubscription(subscriptionCreated.data.object, 'incomplete', T, T + MONTH);

  const paymentIntentCreated = ev('payment_intent.created');
  paymentIntentCreated.data.object.created = T;
  const paymentIntentSucceeded = ev('payment_intent.succeeded');
  forInvoice(paymentIntentSucceeded.data.object, T);
  const chargeSucceeded = ev('charge.succeeded');
  const invoicePaymentPaid = ev('invoice_payment.paid');

  const invoiceUpdated = ev('invoice.updated');
  setInvoice(invoiceUpdated.data.object, 'paid', first);
  invoiceUpdated.data.previous_attributes = { status: 'open' };
  const invoicePaid = ev('invoice.paid');
  setInvoice(invoicePaid.data.object, 'paid', first);
  const invoicePaymentSucceeded = ev('invoice.payment_succeeded');
  setInvoice(invoicePaymentSucceeded.data.object, 'paid', first);

  const subscriptionUpdated = ev('customer.subscription.updated');
  setSubscription(subscriptionUpdated.data.object, 'active', T, T + MONTH);
  subscriptionUpdated.data.previous_attributes = { status: 'incomplete' };

  return [
    customerCreated,
    paymentMethodAttached,
    invoiceCreated,
    invoiceFinalized,
    subscriptionCreated,
    paymentIntentCreated,
    paymentIntentSucceeded,
    chargeSucceeded,
    invoicePaymentPaid,
    invoiceUpdated,
    invoicePaid,
    invoicePaymentSucceeded,
    subscriptionUpdated,
  ];
}

// 14-day trial converting to paid. Two traps this exercises:
// - Stripe bills a $0 invoice (paid, billing_reason subscription_create) when the trial starts.
// - At trial end the subscription turns `active` when the invoice is created, an hour BEFORE payment.
export function subscriptionTrialToPaid(): Stripe.Event[] {
  const { ids, ev, forInvoice } = scenarioBuilder();
  const trialStart = CREATED;
  const trialEnd = trialStart + 14 * DAY;
  const periodEnd = trialEnd + MONTH;
  const payAt = trialEnd + HOUR;

  const trialInvoice: InvoiceSpec = {
    amount: 0,
    reason: 'subscription_create',
    created: trialStart,
    periodStart: trialStart,
    periodEnd: trialStart,
  };
  // A subscription_cycle invoice covers the period that just ended: here, the trial.
  const firstPaid: InvoiceSpec = {
    amount: 1000,
    reason: 'subscription_cycle',
    created: trialEnd,
    periodStart: trialStart,
    periodEnd: trialEnd,
  };
  const inTrial = (sub: Stripe.Subscription) => {
    setSubscription(sub, 'trialing', trialStart, trialEnd);
    sub.trial_start = trialStart;
    sub.trial_end = trialEnd;
  };

  const customerCreated = ev('customer.created');
  const paymentMethodAttached = ev('payment_method.attached');

  const trialInvoiceEvents = (
    ['invoice.created', 'invoice.finalized', 'invoice.paid', 'invoice.payment_succeeded'] as const
  ).map((type) => {
    const event = ev(type);
    setInvoice(event.data.object, 'paid', trialInvoice);
    return event;
  });

  const subscriptionCreated = ev('customer.subscription.created');
  inTrial(subscriptionCreated.data.object);
  const trialWillEnd = ev('customer.subscription.trial_will_end', trialEnd - 3 * DAY);
  inTrial(trialWillEnd.data.object);

  ids.fresh('invoice');
  const invoiceCreated = ev('invoice.created', trialEnd);
  setInvoice(invoiceCreated.data.object, 'draft', firstPaid, { nextPaymentAttempt: payAt });

  const subscriptionUpdated = ev('customer.subscription.updated', trialEnd);
  const updated = subscriptionUpdated.data.object;
  setSubscription(updated, 'active', trialEnd, periodEnd);
  updated.trial_start = trialStart;
  updated.trial_end = trialEnd;
  const previousItems = structuredClone(updated.items);
  for (const item of previousItems.data) {
    item.current_period_start = trialStart;
    item.current_period_end = trialEnd;
  }
  subscriptionUpdated.data.previous_attributes = {
    status: 'trialing',
    // Stripe sends only `data` here; the SDK types previous_attributes as a full ApiList.
    items: { data: previousItems.data } as Stripe.ApiList<Stripe.SubscriptionItem>,
  };

  const invoiceFinalized = ev('invoice.finalized', payAt);
  setInvoice(invoiceFinalized.data.object, 'open', firstPaid);
  const paymentIntentCreated = ev('payment_intent.created', payAt);
  paymentIntentCreated.data.object.created = payAt;
  const paymentIntentSucceeded = ev('payment_intent.succeeded', payAt);
  forInvoice(paymentIntentSucceeded.data.object, payAt);
  const chargeSucceeded = ev('charge.succeeded', payAt);
  chargeSucceeded.data.object.created = payAt;
  const invoicePaymentPaid = ev('invoice_payment.paid', payAt);
  Object.assign(invoicePaymentPaid.data.object, {
    created: payAt,
    status_transitions: { canceled_at: null, paid_at: payAt },
  });

  const paidEvents = (
    ['invoice.updated', 'invoice.paid', 'invoice.payment_succeeded'] as const
  ).map((type) => {
    const event = ev(type, payAt);
    setInvoice(event.data.object, 'paid', firstPaid, { paidAt: payAt });
    // Finalization and payment land in one update, so Stripe reports the draft as previous state.
    if (type === 'invoice.updated') event.data.previous_attributes = { status: 'draft' };
    return event;
  });

  return [
    customerCreated,
    paymentMethodAttached,
    ...trialInvoiceEvents,
    subscriptionCreated,
    trialWillEnd,
    invoiceCreated,
    subscriptionUpdated,
    invoiceFinalized,
    paymentIntentCreated,
    paymentIntentSucceeded,
    chargeSucceeded,
    invoicePaymentPaid,
    ...paidEvents,
  ];
}

// An active subscription renews, the card is declined, the subscription goes past_due, and Smart Retries
// fails again. The retry reuses the same PaymentIntent with a new charge.
export function subscriptionRenewalFailed(): Stripe.Event[] {
  const { ids, ev, forInvoice } = scenarioBuilder();
  const periodStart = CREATED;
  const renewal = periodStart + MONTH;
  const nextPeriodEnd = renewal + MONTH;
  const firstAttempt = renewal + HOUR;
  // shortcut: retry delays come from the account's Smart Retries schedule; these are typical values.
  const retry = firstAttempt + 2 * DAY;
  const nextRetry = retry + 7 * DAY;

  const renewalInvoice: InvoiceSpec = {
    amount: 1000,
    reason: 'subscription_cycle',
    created: renewal,
    periodStart,
    periodEnd: renewal,
  };

  const invoiceCreated = ev('invoice.created', renewal);
  setInvoice(invoiceCreated.data.object, 'draft', renewalInvoice, {
    nextPaymentAttempt: firstAttempt,
  });

  const subscriptionRenewed = ev('customer.subscription.updated', renewal);
  setSubscription(subscriptionRenewed.data.object, 'active', renewal, nextPeriodEnd);
  const previousItems = structuredClone(subscriptionRenewed.data.object.items);
  for (const item of previousItems.data) {
    item.current_period_start = periodStart;
    item.current_period_end = renewal;
  }
  subscriptionRenewed.data.previous_attributes = {
    items: { data: previousItems.data } as Stripe.ApiList<Stripe.SubscriptionItem>,
  };

  const paymentIntentCreated = ev('payment_intent.created', firstAttempt);
  paymentIntentCreated.data.object.created = firstAttempt;
  const chargeFailed = ev('charge.failed', firstAttempt);
  chargeFailed.data.object.created = firstAttempt;
  const paymentIntentFailed = ev('payment_intent.payment_failed', firstAttempt);
  forInvoice(paymentIntentFailed.data.object, firstAttempt);

  const invoiceFinalized = ev('invoice.finalized', firstAttempt);
  setInvoice(invoiceFinalized.data.object, 'open', renewalInvoice);
  const invoiceAttempted = ev('invoice.updated', firstAttempt);
  setInvoice(invoiceAttempted.data.object, 'open', renewalInvoice, { attemptCount: 1 });
  invoiceAttempted.data.previous_attributes = {
    status: 'draft',
    attempt_count: 0,
    attempted: false,
    next_payment_attempt: firstAttempt,
  };
  // Stripe schedules the retry in a separate update.
  const retryScheduled = ev('invoice.updated', firstAttempt);
  setInvoice(retryScheduled.data.object, 'open', renewalInvoice, {
    attemptCount: 1,
    nextPaymentAttempt: retry,
  });
  retryScheduled.data.previous_attributes = { next_payment_attempt: null };

  const subscriptionPastDue = ev('customer.subscription.updated', firstAttempt);
  setSubscription(subscriptionPastDue.data.object, 'past_due', renewal, nextPeriodEnd);
  subscriptionPastDue.data.previous_attributes = { status: 'active' };

  const invoicePaymentFailed = ev('invoice.payment_failed', firstAttempt);
  setInvoice(invoicePaymentFailed.data.object, 'open', renewalInvoice, {
    attemptCount: 1,
    nextPaymentAttempt: retry,
  });

  ids.fresh('charge');
  const retryChargeFailed = ev('charge.failed', retry);
  retryChargeFailed.data.object.created = retry;
  const retryPaymentIntentFailed = ev('payment_intent.payment_failed', retry);
  forInvoice(retryPaymentIntentFailed.data.object, firstAttempt);
  const retryInvoiceUpdated = ev('invoice.updated', retry);
  setInvoice(retryInvoiceUpdated.data.object, 'open', renewalInvoice, {
    attemptCount: 2,
    nextPaymentAttempt: retry,
  });
  retryInvoiceUpdated.data.previous_attributes = { attempt_count: 1 };
  const retryRescheduled = ev('invoice.updated', retry);
  setInvoice(retryRescheduled.data.object, 'open', renewalInvoice, {
    attemptCount: 2,
    nextPaymentAttempt: nextRetry,
  });
  retryRescheduled.data.previous_attributes = { next_payment_attempt: retry };
  const retryInvoicePaymentFailed = ev('invoice.payment_failed', retry);
  setInvoice(retryInvoicePaymentFailed.data.object, 'open', renewalInvoice, {
    attemptCount: 2,
    nextPaymentAttempt: nextRetry,
  });

  return [
    invoiceCreated,
    subscriptionRenewed,
    paymentIntentCreated,
    chargeFailed,
    paymentIntentFailed,
    invoiceFinalized,
    invoiceAttempted,
    subscriptionPastDue,
    retryScheduled,
    invoicePaymentFailed,
    retryChargeFailed,
    retryPaymentIntentFailed,
    retryInvoiceUpdated,
    retryRescheduled,
    retryInvoicePaymentFailed,
  ];
}
