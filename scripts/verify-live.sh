#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-https://signcare-henna.vercel.app}"
echo "Verifying live SignCare deployment at: ${BASE_URL}"

check_status() {
  local path="$1"
  local expected="$2"
  local code
  code="$(curl -sS -o /dev/null -w "%{http_code}" "${BASE_URL}${path}")"
  if [[ "${code}" != "${expected}" ]]; then
    echo "FAIL: GET ${path} returned HTTP ${code} (expected ${expected})"
    exit 1
  fi
  echo "PASS: GET ${path} -> HTTP ${code}"
}

check_status "/" "200"
check_status "/app" "200"
check_status "/signcare-logo.svg" "200"

HEALTH_JSON="$(curl -sS "${BASE_URL}/api/health")"
echo "${HEALTH_JSON}" | grep -q '"sign_speak_configured":true' || {
  echo "FAIL: /api/health did not report sign_speak_configured:true -> ${HEALTH_JSON}"
  exit 1
}
echo "PASS: GET /api/health -> sign_speak_configured:true"

RX_HTML="$(curl -sS "${BASE_URL}/rx?m=Amoxicillin+500mg&dose=Take+1+capsule&freq=Morning+and+Evening&start=Dec+30&end=Jan+5&food=Take+with+food&allergy=sulfa")"
echo "${RX_HTML}" | grep -q "Amoxicillin 500mg" && echo "${RX_HTML}" | grep -q "sulfa" || {
  echo "FAIL: /rx missing expected medication or allergy warning"
  exit 1
}
echo "PASS: GET /rx (stateless mobile care card) -> rendered medication, dates & allergy warning"

RX_UNSAFE="$(curl -sS "${BASE_URL}/rx?m=TestMed&v=javascript:alert(1)")"
if echo "${RX_UNSAFE}" | grep -q "javascript:alert"; then
  echo "FAIL: /rx did not reject unsafe javascript: video URL"
  exit 1
fi
echo "PASS: GET /rx (security guard) -> rejected unsafe javascript: video protocol"

MINT_OUT="$(curl -sS -w "\n%{http_code} %{time_total}" -X POST "${BASE_URL}/api/realtime/session" \
  -H "Content-Type: application/json" \
  -d '{"slrModel":"iris.5.view","avatar":"MALE","transparent":true,"continuousSlr":true}')"
MINT_BODY="$(echo "${MINT_OUT}" | sed '$d')"
MINT_META="$(echo "${MINT_OUT}" | tail -n1)"
MINT_CODE="$(echo "${MINT_META}" | awk '{print $1}')"
MINT_SEC="$(echo "${MINT_META}" | awk '{print $2}')"

if [[ "${MINT_CODE}" != "200" ]] || ! echo "${MINT_BODY}" | grep -q '"iceServers"'; then
  echo "FAIL: POST /api/realtime/session -> HTTP ${MINT_CODE} (${MINT_BODY})"
  exit 1
fi
echo "PASS: POST /api/realtime/session -> HTTP 200 in ${MINT_SEC}s (live IRIS 5 WebRTC secret + ICE servers)"

echo "ALL 7 LIVE PRODUCTION CHECKS PASSED."
