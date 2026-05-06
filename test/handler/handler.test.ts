import express from 'express';
import Fastify from 'fastify';
import Stripe from 'stripe';
import { stripeEvent } from '../../src/factory/event-factory.js';
import { testWebhookHandler } from '../../src/handler/test-webhook-handler.js';

const SECRET = 'whsec_test_secret_handler_32bytes';

function buildExpressApp(secret?: string) {
  const app = express();
  app.post('/webhooks/stripe', express.raw({ type: 'application/json' }), (req, res) => {
    if (secret) {
      const sig = req.headers['stripe-signature'] as string;
      try {
        const stripe = new Stripe('sk_test_fake', { apiVersion: '' } as any);
        stripe.webhooks.constructEvent(req.body as Buffer, sig, secret);
      } catch {
        res.status(400).json({ error: 'invalid signature' });
        return;
      }
    }
    const body = JSON.parse((req.body as Buffer).toString()) as { type: string };
    res.status(200).json({ received: true, type: body.type });
  });
  return app;
}

async function buildFastifyApp(secret?: string) {
  const app = Fastify();
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    done(null, body);
  });
  app.post('/webhooks/stripe', async (request, reply) => {
    if (secret) {
      const sig = request.headers['stripe-signature'] as string;
      try {
        const stripe = new Stripe('sk_test_fake', { apiVersion: '' } as any);
        stripe.webhooks.constructEvent(request.body as string, sig, secret);
      } catch {
        return reply.status(400).send({ error: 'invalid signature' });
      }
    }
    const body = JSON.parse(request.body as string) as { type: string };
    return reply.status(200).send({ received: true, type: body.type });
  });
  await app.ready();
  return app;
}

describe('testWebhookHandler — Express', () => {
  it('sends the event and receives a 200 response', async () => {
    const app = buildExpressApp();
    const result = await testWebhookHandler(app, {
      route: '/webhooks/stripe',
      event: stripeEvent('payment_intent.succeeded'),
    });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ received: true, type: 'payment_intent.succeeded' });
  });

  it('accepts event type string shorthand', async () => {
    const app = buildExpressApp();
    const result = await testWebhookHandler(app, {
      route: '/webhooks/stripe',
      event: 'charge.succeeded',
    });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ type: 'charge.succeeded' });
  });

  it('sends a valid signed request when secret is provided', async () => {
    const app = buildExpressApp(SECRET);
    const result = await testWebhookHandler(app, {
      route: '/webhooks/stripe',
      event: 'payment_intent.succeeded',
      secret: SECRET,
    });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ received: true });
  });

  it('gets a 400 when no secret is provided but app requires one', async () => {
    const app = buildExpressApp(SECRET);
    const result = await testWebhookHandler(app, {
      route: '/webhooks/stripe',
      event: 'payment_intent.succeeded',
    });
    expect(result.status).toBe(400);
  });
});

describe('testWebhookHandler — Fastify', () => {
  it('sends the event and receives a 200 response', async () => {
    const app = await buildFastifyApp();
    const result = await testWebhookHandler(app, {
      route: '/webhooks/stripe',
      event: stripeEvent('payment_intent.succeeded'),
    });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ received: true, type: 'payment_intent.succeeded' });
  });

  it('accepts event type string shorthand', async () => {
    const app = await buildFastifyApp();
    const result = await testWebhookHandler(app, {
      route: '/webhooks/stripe',
      event: 'invoice.payment_succeeded',
    });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ type: 'invoice.payment_succeeded' });
  });

  it('sends a valid signed request when secret is provided', async () => {
    const app = await buildFastifyApp(SECRET);
    const result = await testWebhookHandler(app, {
      route: '/webhooks/stripe',
      event: 'payment_intent.succeeded',
      secret: SECRET,
    });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ received: true });
  });

  it('gets a 400 when no secret is provided but app requires one', async () => {
    const app = await buildFastifyApp(SECRET);
    const result = await testWebhookHandler(app, {
      route: '/webhooks/stripe',
      event: 'payment_intent.succeeded',
    });
    expect(result.status).toBe(400);
  });
});
