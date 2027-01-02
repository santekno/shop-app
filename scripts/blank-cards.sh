#!/usr/bin/env bash
# Looks for a list that is there but not drawn: opens one search after the
# other by link (each mounts a new list) and counts the times no card is on
# the screen two seconds later.
set -uo pipefail
n=${1:-120} blank=0
terms=(kopi kaos kemeja celana ponsel rice)
adb shell pm clear com.santekno.goshop >/dev/null
adb shell am start -W -n com.santekno.goshop/.MainActivity >/dev/null
sleep 12
for i in $(seq 1 "$n"); do
	term=${terms[$((i % ${#terms[@]}))]}
	adb shell "am start -a android.intent.action.VIEW -d 'goshop:///?q=$term' com.santekno.goshop" >/dev/null 2>&1
	sleep 2
	ui="$(adb exec-out uiautomator dump /dev/tty 2>/dev/null)"
	grep -q "Hasil pencarian" <<<"$ui" || { echo "$i $term: not the search screen"; continue; }
	if ! grep -qiE "content-desc=\"[^\"]*$term[^\"]*, [^\"]*Rp" <<<"$ui"; then
		sleep 5
		ui="$(adb exec-out uiautomator dump /dev/tty 2>/dev/null)"
		grep -qiE "content-desc=\"[^\"]*$term[^\"]*, [^\"]*Rp" <<<"$ui" || { blank=$((blank + 1)); echo "$i $term: BLANK"; }
	fi
done
echo "$blank of $n searches stayed blank"
[ "$blank" -eq 0 ]
