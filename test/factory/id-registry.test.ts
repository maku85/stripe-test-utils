import { IdRegistry } from '../../src/factory/id-registry.js';

describe('IdRegistry', () => {
  it('generates an id with the correct prefix for each key', () => {
    const reg = new IdRegistry();
    expect(reg.get('customer')).toMatch(/^cus_/);
    expect(reg.get('payment_intent')).toMatch(/^pi_/);
    expect(reg.get('subscription')).toMatch(/^sub_/);
    expect(reg.get('invoice')).toMatch(/^in_/);
    expect(reg.get('charge')).toMatch(/^ch_/);
    expect(reg.get('payment_method')).toMatch(/^pm_/);
    expect(reg.get('checkout_session')).toMatch(/^cs_/);
    expect(reg.get('event')).toMatch(/^evt_/);
  });

  it('returns the same id on repeated calls for the same key', () => {
    const reg = new IdRegistry();
    expect(reg.get('customer')).toBe(reg.get('customer'));
    expect(reg.get('subscription')).toBe(reg.get('subscription'));
  });

  it('different instances produce independent ids', () => {
    const a = new IdRegistry();
    const b = new IdRegistry();
    expect(a.get('customer')).not.toBe(b.get('customer'));
  });

  it('fresh() generates a new id and overwrites the stored one', () => {
    const reg = new IdRegistry();
    const first = reg.get('payment_intent');
    const second = reg.fresh('payment_intent');
    expect(second).not.toBe(first);
    expect(reg.get('payment_intent')).toBe(second);
  });

  it('ids have a suffix of 14 alphanumeric characters', () => {
    const reg = new IdRegistry();
    const id = reg.get('customer'); // cus_ + 14 chars
    expect(id).toMatch(/^cus_[A-Za-z0-9]{14}$/);
  });

  it('snapshot returns all generated ids', () => {
    const reg = new IdRegistry();
    reg.get('customer');
    reg.get('invoice');
    const snap = reg.snapshot();
    expect(Object.keys(snap)).toHaveLength(2);
    expect(snap.customer).toMatch(/^cus_/);
    expect(snap.invoice).toMatch(/^in_/);
  });
});
