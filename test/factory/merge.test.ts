import { deepMerge } from '../../src/factory/merge.js';

describe('deepMerge', () => {
  it('merges top-level fields', () => {
    const result = deepMerge({ a: 1, b: 2 }, { b: 99 });
    expect(result).toEqual({ a: 1, b: 99 });
  });

  it('deep merges nested objects', () => {
    const result = deepMerge(
      { data: { object: { amount: 1000, currency: 'usd' } } },
      { data: { object: { amount: 9900 } } },
    );
    expect(result).toEqual({ data: { object: { amount: 9900, currency: 'usd' } } });
  });

  it('replaces arrays wholesale', () => {
    const result = deepMerge(
      { payment_method_types: ['card'] },
      { payment_method_types: ['sepa_debit'] },
    );
    expect(result).toEqual({ payment_method_types: ['sepa_debit'] });
  });

  it('preserves target fields not present in override', () => {
    const result = deepMerge(
      { id: 'pi_abc', amount: 1000, currency: 'usd', status: 'succeeded' },
      { amount: 9900 },
    );
    expect(result).toEqual({ id: 'pi_abc', amount: 9900, currency: 'usd', status: 'succeeded' });
  });

  it('handles null override values', () => {
    const result = deepMerge({ customer: 'cus_123' as string | null }, { customer: null });
    expect(result).toEqual({ customer: null });
  });

  it('does not mutate the target', () => {
    const target = { data: { object: { amount: 1000 } } };
    deepMerge(target, { data: { object: { amount: 9900 } } });
    expect(target.data.object.amount).toBe(1000);
  });

  it('handles three levels of nesting', () => {
    const result = deepMerge({ a: { b: { c: 1, d: 2 } } }, { a: { b: { c: 99 } } });
    expect(result).toEqual({ a: { b: { c: 99, d: 2 } } });
  });
});
