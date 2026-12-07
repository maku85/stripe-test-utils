# Splits captured events per flow and phase, anonymizes them, and writes one file per scenario.
# Run by capture.sh from its work dir (reads events.jsonl and flows there). Usage: extract.py <out dir>
import json, re, sys
OUT = sys.argv[1]
ev = [json.loads(l) for l in open('events.jsonl')]
ev.reverse(); ev.sort(key=lambda e: e['created'])
flows = {l.split()[0]: l.split()[1] for l in open('flows')}  # 'A cus_...' per line
NOISE = {'customer.updated', 'invoice.upcoming', 'setup_intent.created', 'setup_intent.succeeded'}

objs = [e['data']['object'] for e in ev]
inv_reason = {o['id']: o['billing_reason'] for o in objs if o.get('object') == 'invoice' and o.get('id')}
pi_inv = {o['id']: o['payment_details']['order_reference'] for o in objs
          if o.get('object') == 'payment_intent' and (o.get('payment_details') or {}).get('order_reference')}
ch_pi = {o['id']: o['payment_intent'] for o in objs if o.get('object') == 'charge'}

def customer(o):
    if o.get('object') == 'customer': return o['id']
    if o.get('object') == 'invoice_payment':
        return next((x.get('customer') for x in objs if x.get('id') == o['invoice']), None)
    c = o.get('customer'); return c if isinstance(c, str) else None

def phase(e):
    o = e['data']['object']; t = o.get('object'); pa = e['data'].get('previous_attributes') or {}
    inv = {'invoice': o.get('id'), 'invoice_payment': o.get('invoice'), 'payment_intent': pi_inv.get(o.get('id')),
           'charge': pi_inv.get(ch_pi.get(o.get('id')))}.get(t)
    if inv: return 'create' if inv_reason.get(inv) == 'subscription_create' else 'cycle'
    if t == 'subscription':
        if e['type'] == 'customer.subscription.created' or pa.get('status') == 'incomplete': return 'create'
        if e['type'] == 'customer.subscription.trial_will_end': return 'create'
        return 'cycle'
    return 'create'  # customer, payment_method

ids = {}
def anon(v):
    if isinstance(v, dict):
        # context = account id; fingerprints identify cards across the account
        return {k: ('redacted' if k in ('fingerprint', 'idempotency_key') and x else anon(x))
                for k, x in v.items() if k != 'context'}
    if isinstance(v, list): return [anon(x) for x in v]
    if isinstance(v, str):
        if v.startswith('http'): return 'https://redacted.invalid/'
        if '_secret_' in v: return 'redacted_secret'
        if '@' in v: return 'test@example.com'
        def rep(m):
            k = m.group(0)
            if k not in ids: ids[k] = '%s_%012d' % (m.group(1), len(ids) + 1)
            return ids[k]
        return re.sub(r'\b([a-z]+(?:_[a-z]+)?)_[A-Za-z0-9]{12,}\b', rep, v)
    return v

pick = {
    'subscription.created_and_active': ('B', {'create'}),
    'subscription.trial_to_paid': ('A', {'create', 'cycle'}),
    'subscription.renewal_failed': ('C', {'cycle'}),
}
for name, (flow, phases) in pick.items():
    sel = [e for e in ev if customer(e['data']['object']) == flows[flow] and e['type'] not in NOISE and phase(e) in phases]
    json.dump([anon(e) for e in sel], open(f'{OUT}/{name}.json', 'w'), indent=1)
    print(name, len(sel), sorted(e['type'] for e in sel))
