#!/usr/bin/env bash
# Installs the simulator build, starts it, and checks it is still running. Used by .github/workflows/native-ios.yml.
set -euo pipefail
cd "$(dirname "$0")/.."

app="$(ls -d apps/mobile/ios/build/Build/Products/Release-iphonesimulator/*.app)"
id=com.santekno.goshop
udid="$(xcrun simctl list devices available -j | python3 -c '
import json, sys
for runtime, devices in sorted(json.load(sys.stdin)["devices"].items(), reverse=True):
    for d in devices:
        if "iOS" in runtime and d["name"].startswith("iPhone"):
            print(d["udid"]); sys.exit()')"
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b >/dev/null
xcrun simctl install "$udid" "$app"

xcrun simctl launch "$udid" "$id"
sleep 25
# In the log, where it can be looked at: what the buyer would see.
xcrun simctl io "$udid" screenshot --type=jpeg launch.jpg >/dev/null 2>&1
sips -Z 800 -s formatOptions 50 launch.jpg >/dev/null
echo "PICTURE ios-launch"
echo "SCREEN $(base64 -i launch.jpg | tr -d '\n')"
xcrun simctl spawn "$udid" launchctl list | grep "$id" || { echo "the app has stopped" >&2; exit 1; }
