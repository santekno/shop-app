#!/usr/bin/env bash
# Looks for a list that is there but not drawn: opens one search after the
# other by link (each mounts a new list) and counts the times no card is on
# the screen two seconds later.
set -uo pipefail
n=${1:-120} blank=0 invalid=0
terms=(ponsel kemeja celana)
adb shell pm clear com.santekno.goshop >/dev/null
adb shell am start -W -n com.santekno.goshop/.MainActivity >/dev/null
sleep 12
for i in $(seq 1 "$n"); do
	term=${terms[$((i % ${#terms[@]}))]}
	# Another mix of capitals is another cache key, so every search goes to
	# the API: the previous products show first and are replaced mid-fade.
	query="$(python3 -c 'import sys
t, k = sys.argv[1], int(sys.argv[2])
print("".join(c.upper() if k >> j & 1 else c for j, c in enumerate(t)))' "$term" "$((i / ${#terms[@]}))")"
	adb shell "am start -a android.intent.action.VIEW -d 'goshop:///?q=$query' com.santekno.goshop" >/dev/null 2>&1
	sleep 2
	ui="$(adb exec-out uiautomator dump /dev/tty 2>/dev/null)"
	grep -q "Hasil pencarian" <<<"$ui" || {
		# Say what was there, and start over: such a round counts for nothing.
		invalid=$((invalid + 1))
		[ "$invalid" -gt 3 ] || { echo "$i $term: not the search screen: $(head -c 300 <<<"$ui")"; adb exec-out screencap -p >/tmp/invalid.png; python3 -c "
import base64,io
from PIL import Image
im=Image.open('/tmp/invalid.png').convert('RGB'); im.thumbnail((420,900)); b=io.BytesIO(); im.save(b,'JPEG',quality=50)
print('PICTURE invalid-$invalid'); print('SCREEN '+base64.b64encode(b.getvalue()).decode())"; }
		adb shell am force-stop com.santekno.goshop
		adb shell am start -W -n com.santekno.goshop/.MainActivity >/dev/null
		sleep 8
		continue
	}
	if ! grep -qiE "content-desc=\"[^\"]*$term[^\"]*, [^\"]*Rp" <<<"$ui"; then
		sleep 5
		ui="$(adb exec-out uiautomator dump /dev/tty 2>/dev/null)"
		grep -qiE "content-desc=\"[^\"]*$term[^\"]*, [^\"]*Rp" <<<"$ui" || { blank=$((blank + 1)); echo "$i $term: BLANK"; }
	fi
done
echo "$blank of $((n - invalid)) searches stayed blank ($invalid rounds did not count)"
[ "$blank" -eq 0 ] && [ "$invalid" -lt $((n / 10)) ]
