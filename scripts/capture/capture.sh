#!/bin/bash
# Records real subscription event sequences from a Stripe TEST-mode account and writes them, anonymized,
# to test/fixtures/captured/. Needs the Stripe CLI logged in to a sandbox (`stripe login`), plus jq and python3.
# Uses one test clock with three customers (A: trial, B: default_incomplete, C: renewal failure), then deletes it.
#
# Events are received through `stripe listen --latest`, so they use the CLI's latest API version: it must
# match the `stripe` devDependency's API version (captured.test.ts checks this).
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WORK=$(mktemp -d)
cd "$WORK"
echo "work dir: $WORK"

s() { stripe "$@" 2>/dev/null | sed -n '/^{/,$p'; }   # strip the CLI banner
need() { local v; v=$(jq -r "$1"); [[ "$v" != "null" && -n "$v" ]] || { echo "FAILED: $1" >&2; exit 1; }; echo "$v"; }

stripe listen --latest --format JSON --events-from @self --skip-update > events.raw 2> listen.err &
LISTEN=$!
trap 'kill $LISTEN 2>/dev/null || true' EXIT
for _ in $(seq 1 30); do grep -q Ready listen.err && break; sleep 1; done
grep -q Ready listen.err || { echo "stripe listen did not start" >&2; cat listen.err >&2; exit 1; }

DAY=86400
T0=$(date +%s)
CLOCK=$(s post /v1/test_helpers/test_clocks -d frozen_time=$T0 -d name=stu-capture | need .id)
wait_ready() {
  for _ in $(seq 1 90); do
    [[ $(s get "/v1/test_helpers/test_clocks/$CLOCK" | jq -r .status) == ready ]] && return 0
    sleep 4
  done
  echo "clock not ready" >&2; exit 1
}
advance() { echo "advance to +$(( ($1 - T0) / DAY ))d"; s post "/v1/test_helpers/test_clocks/$CLOCK/advance" -d frozen_time="$1" >/dev/null; wait_ready; }

PRICE=$(s post /v1/prices -d unit_amount=1000 -d currency=usd -d "recurring[interval]=month" \
  -d "product_data[name]=stu capture" | need .id)
mkcus() {
  s post /v1/customers -d test_clock="$CLOCK" -d email="$1@example.com" \
    -d payment_method=pm_card_visa -d "invoice_settings[default_payment_method]=pm_card_visa" | need .id
}

# A: 14-day trial converting to paid
CUS_A=$(mkcus trial)
s post /v1/subscriptions -d customer="$CUS_A" -d "items[0][price]=$PRICE" -d trial_period_days=14 | need .id >/dev/null

# B: payment_behavior=default_incomplete, first invoice confirmed server-side
CUS_B=$(mkcus immediate)
SUB_B=$(s post /v1/subscriptions -d customer="$CUS_B" -d "items[0][price]=$PRICE" \
  -d payment_behavior=default_incomplete -d "expand[]=latest_invoice.payments")
PI_B=$(echo "$SUB_B" | need '.latest_invoice.payments.data[0].payment.payment_intent')
PM_B=$(s get "/v1/customers/$CUS_B" | need .invoice_settings.default_payment_method)
s post "/v1/payment_intents/$PI_B/confirm" -d payment_method="$PM_B" | need .status >/dev/null

# C: first payment succeeds, then the default card starts failing
CUS_C=$(mkcus renewalfail)
s post /v1/subscriptions -d customer="$CUS_C" -d "items[0][price]=$PRICE" | need .id >/dev/null
wait_ready
PM_FAIL=$(s post /v1/payment_methods/pm_card_chargeCustomerFail/attach -d customer="$CUS_C" | need .id)
s post "/v1/customers/$CUS_C" -d "invoice_settings[default_payment_method]=$PM_FAIL" >/dev/null

printf '%s\n' "A $CUS_A" "B $CUS_B" "C $CUS_C" > flows

advance $((T0 + 11*DAY + 3600))   # A: trial_will_end
advance $((T0 + 15*DAY))          # A: trial ends, first charge
advance $((T0 + 32*DAY))          # B, C: first renewal (C fails)
# C: first retry only. Stripe picks the retry times (Smart Retries or the account's schedule), so read
# the next one instead of advancing a fixed number of days, which could take in later retries too.
RETRY=$(s get /v1/invoices -d customer="$CUS_C" -d limit=1 | need '.data[0].next_payment_attempt')
advance $((RETRY + 3600))
sleep 15                          # let the last deliveries arrive
kill $LISTEN

# Clean up the sandbox: deleting the clock deletes its customers and subscriptions.
s delete "/v1/test_helpers/test_clocks/$CLOCK" --confirm >/dev/null
PROD=$(s get "/v1/prices/$PRICE" | jq -r .product)
s post "/v1/prices/$PRICE" -d active=false >/dev/null
s post "/v1/products/$PROD" -d active=false >/dev/null

# Keep only event lines, newest first (the order extract.py expects, like GET /v1/events).
python3 -I -c "
import json
ev=[json.loads(l) for l in open('events.raw') if l.startswith('{') and '\"object\":\"event\"' in l.replace(' ','')]
ev.sort(key=lambda e:e['created']); ev.reverse()
open('events.jsonl','w').write(''.join(json.dumps(e)+'\n' for e in ev))
"
python3 -I "$ROOT/scripts/capture/extract.py" "$ROOT/test/fixtures/captured"
