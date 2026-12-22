#!/bin/bash
# Second Life Passport · Health Check (macOS)
# Reads battery data straight from the battery controller and opens the Repair Station pre-filled.
set -euo pipefail
SITE="${SLP_SITE:-https://mattjunior039.github.io/second-life-passport/}"

data=$(ioreg -rn AppleSmartBattery)
echo "$data" | grep -q '"DesignCapacity"=' || { echo "No battery found on this Mac."; exit 1; }
design=$(echo "$data" | grep -o '"DesignCapacity"=[0-9]*' | head -1 | cut -d= -f2)
full=$(echo "$data" | grep -o '"NominalChargeCapacity"=[0-9]*' | head -1 | cut -d= -f2)
cycles=$(echo "$data" | grep -E '^\s*\|?\s*"CycleCount" = ' | head -1 | grep -o '[0-9]*$')
model=$(system_profiler SPHardwareDataType | awk -F': ' '/Model Name/{print $2; exit}')
serial=$(ioreg -rd1 -c IOPlatformExpertDevice | awk -F'"' '/IOPlatformSerialNumber/{print $4}')

health=$(awk -v f="$full" -v d="$design" 'BEGIN { printf "%.1f", f / d * 100 }')
echo "Model:        $model"
echo "Design:       $design mAh"
echo "Full charge:  $full mAh"
echo "Health:       $health %"
echo "Cycles:       $cycles"
echo "Serial ends:  ${serial: -4}  (check it against the label)"

enc() { # no python here: Macs don't come with it
  local LC_ALL=C text="$1" i c
  for ((i = 0; i < ${#text}; i++)); do
    c="${text:i:1}"
    case "$c" in [a-zA-Z0-9._~-]) printf '%s' "$c" ;; *) printf '%%%02X' "$(( $(printf '%d' "'$c") & 255 ))" ;; esac
  done
}
# Only the last 4 of the serial number, and everything after #, which browsers never send to a server.
url="${SITE}create/#model=$(enc "$model")&source=$(enc "macOS battery controller")&design=$design&full=$full&cycles=$cycles&serial=$(enc "${serial: -4}")"
echo "Opening Repair Station: $url"
open "$url"
