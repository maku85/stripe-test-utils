import type Stripe from 'stripe';
import { checkoutCompletedWithSubscription } from './checkout.scenario.js';
import { paymentFailedThenSucceeded } from './payment.scenario.js';
import { subscriptionCreatedAndActive } from './subscription.scenario.js';

type ScenarioMap = {
  'subscription.created_and_active': Stripe.Event[];
  'payment.failed_then_succeeded': Stripe.Event[];
  'checkout.completed_with_subscription': Stripe.Event[];
};

export type ScenarioName = keyof ScenarioMap;

const scenarios: Record<ScenarioName, () => Stripe.Event[]> = {
  'subscription.created_and_active': subscriptionCreatedAndActive,
  'payment.failed_then_succeeded': paymentFailedThenSucceeded,
  'checkout.completed_with_subscription': checkoutCompletedWithSubscription,
};

export function stripeScenario<T extends ScenarioName>(name: T): ScenarioMap[T] {
  const factory = scenarios[name];
  if (!factory) {
    throw new Error(`stripe-test-utils: no scenario defined for "${name}"`);
  }
  return factory() as ScenarioMap[T];
}
