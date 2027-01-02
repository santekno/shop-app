#!/usr/bin/env bash
# Looks for a list that is there but not drawn. Each round is a first launch
# followed by a typed search, the moments at which the Maestro flows once
# found a row of products missing: the cards mount while data still changes.
set -uo pipefail
# An adb call can hang for good; a round without an answer does not count.
adb() { timeout 40 adb "$@"; }
n=${1:-60} blank=0 invalid=0
card='content-desc="Kopi Arabika Gayo 250 g, Rp'
ui() { adb exec-out uiautomator dump /dev/tty 2>/dev/null; }
# has <text>: on the screen now, or after another five seconds?
has() { grep -q "$1" <<<"$(ui)" || { sleep 5; grep -q "$1" <<<"$(ui)"; }; }
for i in $(seq 1 "$n"); do
	echo "round $i, $(date +%T)"
	adb shell pm clear com.santekno.goshop >/dev/null
	adb shell am start -W -n com.santekno.goshop/.MainActivity >/dev/null
	sleep 3
	has "Produk unggulan" || { invalid=$((invalid + 1)); echo "$i: no home screen"; continue; }
	# A swipe along the featured row, as soon as it is there.
	adb shell input swipe 400 1600 100 1600 150
	has 'content-desc="\(Rice Cooker\|Ponsel Android\|Kaos Polos Hitam\)[^"]*Rp' || { blank=$((blank + 1)); echo "$i: BLANK featured row"; }
	adb shell input tap 480 310
	sleep 1
	adb shell input text k
	sleep 1
	adb shell input text opi
	sleep 2
	has "Hasil pencarian" || { invalid=$((invalid + 1)); echo "$i: no search screen"; continue; }
	has "$card" || { blank=$((blank + 1)); echo "$i: BLANK search"; }
done
echo "$blank lists stayed blank in $n rounds ($invalid did not count)"
[ "$blank" -eq 0 ] && [ "$invalid" -le $((n / 10)) ]
