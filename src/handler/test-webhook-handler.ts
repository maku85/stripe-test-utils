import Stripe from 'stripe';
import { type SupportedEventType, stripeEvent } from '../factory/event-factory.js';

export interface WebhookHandlerOptions {
  route: string;
  event: Stripe.Event | SupportedEventType;
  secret?: string;
}

export interface WebhookHandlerResult {
  status: number;
  body: unknown;
  headers: Record<string, string>;
}

interface FastifyLike {
  inject: (opts: {
    method: string;
    url: string;
    headers: Record<string, string>;
    payload: string;
  }) => Promise<{
    statusCode: number;
    json: () => unknown;
    headers: Record<string, string>;
  }>;
}

function isFastify(app: unknown): app is FastifyLike {
  return (
    typeof app === 'object' && app !== null && typeof (app as FastifyLike).inject === 'function'
  );
}

let _stripe: Stripe | undefined;
function getStripe(): Stripe {
  if (!_stripe) {
    // biome-ignore lint/suspicious/noExplicitAny: apiVersion is a string literal tied to the SDK version; generateTestHeaderString ignores it at runtime
    _stripe = new Stripe('sk_test_fake', { apiVersion: '' } as any);
  }
  return _stripe;
}

function buildPayloadAndHeaders(
  event: Stripe.Event,
  secret: string | undefined,
): { payload: string; headers: Record<string, string> } {
  const payload = JSON.stringify(event);
  if (secret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const header = getStripe().webhooks.generateTestHeaderString({ payload, secret, timestamp });
    return { payload, headers: { 'stripe-signature': header, 'content-type': 'application/json' } };
  }
  return { payload, headers: { 'content-type': 'application/json' } };
}

async function runFastify(
  app: FastifyLike,
  route: string,
  payload: string,
  headers: Record<string, string>,
): Promise<WebhookHandlerResult> {
  const response = await app.inject({ method: 'POST', url: route, headers, payload });
  let body: unknown;
  try {
    body = response.json();
  } catch {
    body = null;
  }
  return { status: response.statusCode, body, headers: response.headers };
}

async function runExpress(
  app: unknown,
  route: string,
  payload: string,
  headers: Record<string, string>,
): Promise<WebhookHandlerResult> {
  let supertest: typeof import('supertest');
  try {
    supertest = (await import('supertest')).default;
  } catch {
    throw new Error(
      'stripe-test-utils: supertest is required for Express support. Install it: npm install --save-dev supertest',
    );
  }

  const req = supertest(app as Parameters<typeof supertest>[0])
    .post(route)
    .set(headers)
    .send(payload);

  const response = await req;
  let body: unknown;
  try {
    body = typeof response.body === 'string' ? JSON.parse(response.body) : response.body;
  } catch {
    body = response.body;
  }

  const responseHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(response.headers as Record<string, unknown>)) {
    if (typeof v === 'string') responseHeaders[k] = v;
    else if (Array.isArray(v)) responseHeaders[k] = v.join(', ');
  }

  return { status: response.status, body, headers: responseHeaders };
}

export async function testWebhookHandler(
  app: unknown,
  options: WebhookHandlerOptions,
): Promise<WebhookHandlerResult> {
  const { route, secret } = options;

  const resolvedEvent: Stripe.Event =
    typeof options.event === 'string' ? stripeEvent(options.event) : options.event;

  const { payload, headers } = buildPayloadAndHeaders(resolvedEvent, secret);

  if (isFastify(app)) {
    return runFastify(app, route, payload, headers);
  }
  return runExpress(app, route, payload, headers);
}
