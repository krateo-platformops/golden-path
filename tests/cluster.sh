#!/usr/bin/env bash
# Installs the chart in a kind cluster with the strictest pod rules, and lets the robot play the game that it serves.
#   tests/cluster.sh <folder for pictures>         (needs kind, kubectl, helm, node and playwright)
set -euo pipefail
cd "$(dirname "$0")/.."
pictures=${1:?folder for pictures}; mkdir -p "$pictures"; work=$(mktemp -d); forward=
trap '[ -z "$forward" ] || kill "$forward" 2>/dev/null || true; kind delete cluster --name golden-path >/dev/null 2>&1; rm -rf "$work"' EXIT
connect() { kubectl port-forward --namespace games service/my-game 8080:80 > "$work/forward.log" 2>&1 & forward=$!; for _ in $(seq 1 30); do curl -fsS -o /dev/null http://localhost:8080/ 2>/dev/null && return; sleep 1; done; echo "the game doesn't answer"; cat "$work/forward.log"; exit 1; }
cp -R chart "$work/chart"; sed -i.bak 's/CHART_VERSION/0.0.0/g' "$work/chart/Chart.yaml"
kind create cluster --name golden-path --wait 120s
kubectl create namespace games; kubectl label namespace games pod-security.kubernetes.io/enforce=restricted
helm install my-game "$work/chart" --namespace games --set global.compositionName=my-game --wait --timeout 3m
connect
headers=$(curl -fsSI http://localhost:8080/config.js); echo "$headers"
for want in 'Cache-Control: no-cache' 'Content-Security-Policy:' 'Content-Type: application/javascript'; do grep -qi "$want" <<< "$headers" || { echo "missing header: $want"; exit 1; }; done
curl -fsSI http://localhost:8080/pixelify-sans-700.woff2 | grep -qi 'Content-Type: font/woff2'
node tests/play.mjs http://localhost:8080/ "$pictures"
# A changed order replaces the pod, and the new values are served.
helm upgrade my-game "$work/chart" --namespace games --set global.compositionName=my-game --set difficulty=hard --wait --timeout 3m
kill "$forward" 2>/dev/null || true; connect
curl -fsS http://localhost:8080/config.js | grep -q '"difficulty":"hard"' || { echo 'the changed order is not served'; exit 1; }
kubectl get pods --namespace games -o wide; echo 'the installed game works, also after a change of the order'
