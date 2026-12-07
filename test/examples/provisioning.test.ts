// Example from the README: testing when a webhook handler grants paid access.
// It runs in CI, so it stays in sync with the scenarios.
import type Stripe from 'stripe';
import { stripeScenario } from '../../src/index.js';

type PaidThrough = Map<string, number>; // customer id → end of the paid period (unix seconds)
type RetrieveSubscription = (id: string) => Stripe.Subscription;

const id = (ref: string | { id: string }) => (typeof ref === 'string' ? ref : ref.id);
const periodEnd = (sub: Stripe.Subscription) =>
  Math.max(...sub.items.data.map((item) => item.current_period_end));

// Naive: trusts the subscription status in the event.
function naiveHandler(store: PaidThrough, event: Stripe.Event) {
  if (event.type === 'customer.subscription.updated') {
    const sub = event.data.object;
    if (sub.status === 'active') store.set(id(sub.customer), periodEnd(sub));
  }
}

// Stripe's documented pattern: on invoice.paid, retrieve the subscription and extend access only if it
// is active (https://docs.stripe.com/billing/subscriptions/webhooks).
function handler(store: PaidThrough, event: Stripe.Event, retrieve: RetrieveSubscription) {
  if (event.type !== 'invoice.paid') return;
  const subscriptionRef = event.data.object.parent?.subscription_details?.subscription;
  if (!subscriptionRef) return;
  const sub = retrieve(id(subscriptionRef));
  if (sub.status === 'active') store.set(id(sub.customer), periodEnd(sub));
}

// Stands in for stripe.subscriptions.retrieve(): the subscription as it was when the event was sent.
function subscriptionsAt(events: Stripe.Event[], time: number): RetrieveSubscription {
  return (subscriptionId) => {
    const snapshots = events.filter(
      (e) =>
        e.type.startsWith('customer.subscription.') &&
        e.created <= time &&
        (e.data.object as Stripe.Subscription).id === subscriptionId,
    );
    return snapshots[snapshots.length - 1]!.data.object as Stripe.Subscription;
  };
}

function run(events: Stripe.Event[], until = Number.POSITIVE_INFINITY, order = events) {
  const naive: PaidThrough = new Map();
  const correct: PaidThrough = new Map();
  for (const event of order.filter((e) => e.created <= until)) {
    naiveHandler(naive, event);
    handler(correct, event, subscriptionsAt(events, event.created));
  }
  return { naive, correct };
}

function customerOf(events: Stripe.Event[]) {
  const sub = events.find((e) => e.type.startsWith('customer.subscription.'))!.data.object;
  return id((sub as Stripe.Subscription).customer);
}

describe('example: when does the customer get paid access?', () => {
  it('trial: the subscription turns active an hour before the payment', () => {
    const events = stripeScenario('subscription.trial_to_paid');
    const customer = customerOf(events);
    const trialEnd = events.find((e) => e.type === 'customer.subscription.updated')!.created;

    // At trial end, before the first payment: the naive handler already granted a paid month.
    const beforePayment = run(events, trialEnd);
    expect(beforePayment.naive.has(customer)).toBe(true);
    expect(beforePayment.correct.has(customer)).toBe(false);

    // After the payment both agree.
    const after = run(events);
    expect(after.correct.get(customer)).toBe(after.naive.get(customer));
  });

  it('trial: the $0 invoice at trial start does not count as a payment', () => {
    const events = stripeScenario('subscription.trial_to_paid');
    const trialStart = events[0]!.created;
    expect(run(events, trialStart).correct.size).toBe(0);
  });

  it('failed renewal: the naive handler extends access although the card was declined', () => {
    const events = stripeScenario('subscription.renewal_failed');
    const customer = customerOf(events);
    const { naive, correct } = run(events);
    expect(naive.has(customer)).toBe(true);
    expect(correct.has(customer)).toBe(false);
  });

  it('does not depend on delivery order, which Stripe does not guarantee', () => {
    const events = stripeScenario('subscription.trial_to_paid');
    const expected = run(events).correct;
    for (let seed = 1; seed <= 20; seed++) {
      expect(run(events, Number.POSITIVE_INFINITY, shuffle(events, seed)).correct).toEqual(
        expected,
      );
    }
  });
});

// Deterministic Fisher–Yates so a failure is reproducible.
function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = seed;
  const random = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
