import { readFileSync } from 'node:fs';
import Stripe from 'stripe';
import { type ScenarioName, stripeScenario } from '../../src/scenarios/index.js';

// test/fixtures/captured holds anonymized events recorded from Stripe test mode (API 2026-11-18.endive) with a
// test clock. Re-capture them when moving to a new API version (see ROADMAP.md, "Maintenance").
// Stripe does not guarantee delivery order, so every comparison here is order-independent.

const captured = (name: ScenarioName): Stripe.Event[] =>
  JSON.parse(readFileSync(new URL(`../fixtures/captured/${name}.json`, import.meta.url), 'utf8'));

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Paths present in `fixture` but absent from `real` (arrays compared on their first element). */
function inventedKeys(fixture: unknown, real: unknown, path = ''): string[] {
  if (Array.isArray(fixture) && Array.isArray(real)) {
    return fixture.length && real.length ? inventedKeys(fixture[0], real[0], `${path}[0].`) : [];
  }
  if (!isObj(fixture) || !isObj(real)) return [];
  return Object.keys(fixture).flatMap((k) =>
    k in real ? inventedKeys(fixture[k], real[k], `${path}${k}.`) : [`${path}${k}`],
  );
}

function signature(e: Stripe.Event): string {
  const o = e.data.object as unknown as Obj;
  const prev = (e.data.previous_attributes ?? {}) as Obj;
  return [e.type, o.status, o.billing_reason, prev.status].map((v) => v ?? '-').join(' ');
}

const sorted = (xs: string[]) => [...xs].sort();

describe.each([
  'subscription.created_and_active',
  'subscription.trial_to_paid',
  'subscription.renewal_failed',
] as const)('%s matches events captured from Stripe', (name) => {
  const real = captured(name);
  const events = stripeScenario(name);

  it('was captured with the API version of the installed stripe SDK', () => {
    expect(new Set(real.map((e) => e.api_version))).toEqual(new Set([Stripe.API_VERSION]));
  });

  it('sends the same set of event types', () => {
    expect(sorted(events.map((e) => e.type))).toEqual(sorted(real.map((e) => e.type)));
  });

  it('has the same object states and transitions', () => {
    expect(sorted(events.map(signature))).toEqual(sorted(real.map(signature)));
  });

  it('contains no field that Stripe does not send', () => {
    for (const e of events) {
      // Several real events can share a signature (e.g. invoice.updated); match the closest one.
      const invented = real
        .filter((r) => signature(r) === signature(e))
        .map((r) => inventedKeys(e, r))
        .sort((a, b) => a.length - b.length)[0];
      expect({ type: e.type, invented }).toEqual({
        type: e.type,
        invented: [],
      });
    }
  });
});
