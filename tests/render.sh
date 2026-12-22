#!/usr/bin/env bash
# Renders the chart the way a release stamps it, attacks its values, and writes the site it serves to a folder.
#   tests/render.sh <folder>
set -euo pipefail
cd "$(dirname "$0")/.."
site=${1:?folder for the site}; work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
cp -R chart "$work/chart"; sed -i.bak 's/CHART_VERSION/0.0.0/g' "$work/chart/Chart.yaml"; rm "$work/chart/Chart.yaml.bak"
render() { helm template "$@" --namespace demo-system; }
helm lint --strict "$work/chart"
# Krateo passes `global`; plain Helm doesn't. Both must work, and so must a name that starts with a digit.
render my-game-x1y2z3 "$work/chart" --set global.compositionName=my-game --set-string 'team=A & <b>"Söhne"</b>' --set difficulty=hard --set office.pathColor=#3ec6ff --set office.pet=dog --set office.time=day --set-string 'company.name=Räder & Co' --set-string 'company.product="bikes" <i>' --set-string 'finalMessage=Ask us: #platform' --set language=it > "$work/order.yaml"
render plain "$work/chart" > "$work/plain.yaml"
render 2048-game "$work/chart" --set global=null --set team=null --set company=null --set office=null > "$work/digit.yaml"
# The schema must refuse these, and the message must come from the schema, not from a broken template.
printf 'team: "x\\"\\n---\\nkind: ClusterRoleBinding"\noffice:\n  pathColor: "#ffffff\\"\\n---\\nkind: ClusterRoleBinding"\n' > "$work/evil.yaml"
for wrong in "--set office.pathColor=red" "--set office.pet=lion" "--set office.time=noon" "--set company.name=" "--set company.logo=x" "--set difficulty=impossible" "--set language=xx" "--set team=" "--set unknown=1" "--set image.repository=evil" "-f $work/evil.yaml"; do
  # shellcheck disable=SC2086
  if message=$(render bad "$work/chart" $wrong 2>&1); then echo "the chart accepted: $wrong"; exit 1; fi
  grep -q "values don't meet the specifications of the schema" <<< "$message" || { echo "not refused by the schema: $wrong: $message"; exit 1; }
done
# The longest team name with every dangerous character must stay data.
render quote "$work/chart" --set-json 'team="\"\n---\nkind: {{ x }}"' > "$work/quote.yaml"
mkdir -p "$site"; python3 tests/render.py "$work" "$site"
