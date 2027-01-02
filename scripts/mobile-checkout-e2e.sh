#!/usr/bin/env bash
# The checkout flow on a running emulator or simulator, with the GoShop app
# installed, against `make up` with APP_PAYMENT_PROVIDER=fake and `make seed`.
#
# Maestro drives the app and cannot run a command, and the test gateway is
# paid from a terminal. So: a new buyer (API), part one (the app), the
# payment (make fake-pay), part two (the app), and then the links, the
# offline launch and the stored session (part three).
#
# usage: scripts/mobile-checkout-e2e.sh   (or: make test-mobile-checkout)
set -euo pipefail

: "${COMPOSE:=docker compose}"
: "${API_URL:=http://localhost:8080}"
cd "$(dirname "$0")/.."

email="maestro-$(date +%s)@example.com"
# Made up for this run, for a buyer that exists in this local database only.
password="$(openssl rand -hex 12)"

sql() { $COMPOSE exec -T postgres psql -U goshop -d goshop -v ON_ERROR_STOP=1 -qtA "$@"; }

curl -fsS -o /dev/null -X POST "$API_URL/v1/auth/register" \
	-H 'Content-Type: application/json' \
	-d "{\"name\":\"Budi Santoso\",\"email\":\"$email\",\"password\":\"$password\"}"
# Checkout needs a verified email; the link is in a mail nobody reads here.
sql -v email="$email" <<<"UPDATE users SET email_verified_at = now() WHERE email = :'email';"

maestro test -e EMAIL="$email" -e PASSWORD="$password" apps/mobile/.maestro/checkout/1-order.yaml

order="$(sql -v email="$email" <<<"SELECT o.code FROM orders o JOIN users u ON u.id = o.user_id WHERE u.email = :'email' ORDER BY o.created_at DESC LIMIT 1;")"
[ -n "$order" ] || { echo "mobile-checkout-e2e: the app placed no order" >&2; exit 1; }
make --no-print-directory fake-pay order="$order"

maestro test apps/mobile/.maestro/checkout/2-paid.yaml
maestro test -e ORDER="$order" apps/mobile/.maestro/checkout/3-session.yaml
echo "mobile-checkout-e2e: ok ($order)"
