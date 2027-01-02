#!/usr/bin/env bash
# Every Maestro flow on the running Android emulator, one by one, so that one
# failure does not hide the others. Used by .github/workflows/native-android.yml
# after the APK is built and the API is up and seeded.
set -uo pipefail
cd "$(dirname "$0")/.."

out="$PWD/native-check"
mkdir -p "$out"
apk=apps/mobile/android/app/build/outputs/apk/release/app-release.apk
failed=()

adb install -r "$apk" || exit 1
# "Pixel Launcher isn't responding" belongs to a slow emulator, and covered
# the app in every flow of one run.
adb shell settings put global hide_error_dialogs 1
sleep 30
adb shell am force-stop com.google.android.apps.nexuslauncher
adb logcat -c

run() {
	local name=$1
	shift
	echo "::group::$name"
	if "$@"; then
		echo "::endgroup::"
		echo "PASS $name"
	else
		echo "::endgroup::"
		echo "FAIL $name"
		failed+=("$name")
		adb exec-out screencap -p >"$out/$name.png"
		# Small and in the log too, where it can be read without the artifact.
		python3 - "$out/$name.png" <<-'PY' || true
			import base64, io, sys
			from PIL import Image
			im = Image.open(sys.argv[1]).convert("RGB")
			im.thumbnail((420, 900))
			b = io.BytesIO(); im.save(b, "JPEG", quality=55)
			print("SCREEN " + base64.b64encode(b.getvalue()).decode())
		PY
		adb logcat -d -t 4000 | grep -vE ' Maestro ' | grep -E 'ReactNative|Splash|goshop|ANR' | tail -25 | cut -c1-220
		# What a screen reader, and Maestro, could see at that moment.
		maestro hierarchy 2>/dev/null |
			grep -oE '"(text|accessibilityText|hintText)" *: *"[^"]+"' | sort -u | head -60
	fi
}

for flow in apps/mobile/.maestro/*.yaml; do
	run "$(basename "$flow" .yaml)" maestro test --debug-output "$out" "$flow"
done
# Twice more: it was the flow that failed now and then.
run home-filter-sheet-2 maestro test apps/mobile/.maestro/home-filter-sheet.yaml
run home-filter-sheet-3 maestro test apps/mobile/.maestro/home-filter-sheet.yaml
run checkout ./scripts/mobile-checkout-e2e.sh

# The fingerprint. After the other flows: it gives the emulator a PIN.
biometrics() {
	local email password
	email="finger-$(date +%s)@example.com"
	password="$(openssl rand -hex 12)"
	curl -fsS -o /dev/null -X POST http://localhost:8080/v1/auth/register \
		-H 'Content-Type: application/json' \
		-d "{\"name\":\"Budi Santoso\",\"email\":\"$email\",\"password\":\"$password\"}" || return 1
	python3 scripts/android-enroll-finger.py || return 1
	maestro test -e EMAIL="$email" -e PASSWORD="$password" apps/mobile/.maestro/biometrics/1-ask.yaml || return 1
	adb emu finger touch 1
	sleep 1
	adb emu finger remove
	maestro test apps/mobile/.maestro/biometrics/2-on.yaml
}
run biometrics biometrics

# A crash at launch is rare and would hide behind a retry: open the app many
# times on empty storage, and count. (One known cause is not ours: GWP-ASan on
# x86_64 emulators, react-native-reanimated issue 10960.)
launches() {
	local i died=0
	adb logcat -b crash -c
	for i in $(seq 1 "${LAUNCHES:-20}"); do
		adb shell pm clear com.santekno.goshop >/dev/null
		adb shell am start -W -n com.santekno.goshop/.MainActivity >/dev/null
		sleep 5
		adb shell pidof com.santekno.goshop >/dev/null || { died=$((died + 1)); echo "launch $i: the app is gone"; }
	done
	echo "$died of ${LAUNCHES:-20} launches died"
	[ "$died" -eq 0 ]
}
run launches launches
run blank-cards ./scripts/blank-cards.sh 20

adb logcat -d >"$out/logcat.txt"
echo "--- native crashes"
adb logcat -b crash -d | cut -c1-260 | head -150
echo "--- crashes and JavaScript errors"
grep -E 'FATAL EXCEPTION|ReactNativeJS.*(Error|Warning)|AndroidRuntime: ' "$out/logcat.txt" | head -40

echo "--- ${#failed[@]} failed: ${failed[*]:-none}"
[ ${#failed[@]} -eq 0 ]
