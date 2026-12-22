#!/usr/bin/env bash
# Renders the chart the way a release stamps it, checks the values it must refuse, and writes the site it serves to a folder.
#   tests/render.sh <folder>
set -euo pipefail
cd "$(dirname "$0")/.."
site=${1:?folder for the site}; copy=$(mktemp -d); trap 'rm -rf "$copy"' EXIT
cp -R chart "$copy/chart"; sed -i.bak 's/CHART_VERSION/0.0.0/g' "$copy/chart/Chart.yaml"; rm "$copy/chart/Chart.yaml.bak"
# Krateo passes `global` at install, which an offline render doesn't see: the closed schema must accept it.
helm lint --strict "$copy/chart" --set global.compositionName=my-game
helm template my-game "$copy/chart" --namespace demo-system --set global.compositionName=my-game > "$copy/out.yaml"
for wrong in pathColor=red difficulty=impossible language=xx team= unknown=1 image.digest=latest; do
  if helm template my-game "$copy/chart" --set "$wrong" > /dev/null 2>&1; then echo "the schema accepted $wrong"; exit 1; fi
done
mkdir -p "$site"
python3 - "$copy/out.yaml" "$site" <<'PY'
import base64, pathlib, sys, yaml
docs = [d for d in yaml.safe_load_all(open(sys.argv[1])) if d]
site = pathlib.Path(sys.argv[2]); config = next(d for d in docs if d['kind'] == 'ConfigMap')
for name, text in config['data'].items(): (site / name).write_text(text + '\n')
for name, data in config['binaryData'].items(): (site / name).write_bytes(base64.b64decode(data))
for name in ('index.html', 'style.css', 'world.js', 'art.js', 'text.js', 'play.js', 'logo.svg'):
    assert (site / name).read_text().strip() == pathlib.Path('chart/files', name).read_text().strip(), f'{name} changed while rendering'
for font in pathlib.Path('chart/files').glob('*.woff2'): assert (site / font.name).read_bytes() == font.read_bytes(), f'{font.name} changed while rendering'
size = len(open(sys.argv[1]).read()); assert size < 700_000, f'{size} bytes is too close to the 1 MiB limit of a ConfigMap'
print('rendered', ', '.join(sorted({d['kind'] for d in docs})), f'({size // 1024} KB)')
PY
