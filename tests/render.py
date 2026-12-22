"""Checks what the chart rendered, and unpacks the site it serves. Called by render.sh."""
import base64, json, pathlib, re, subprocess, sys
import yaml

work, site = map(pathlib.Path, sys.argv[1:])
FILES = pathlib.Path('chart/files')
KINDS = ['ConfigMap', 'ConfigMap', 'Deployment', 'Service']


def load(name):
    docs = [d for d in yaml.safe_load_all((work / f'{name}.yaml').read_text()) if d]
    assert sorted(d['kind'] for d in docs) == KINDS, f'{name}: unexpected objects {[d["kind"] for d in docs]}'
    pod = next(d for d in docs if d['kind'] == 'Deployment')['spec']['template']['spec']
    assert len(pod['containers']) == 1 and re.fullmatch(r'ghcr\.io/nginx/nginx-unprivileged@sha256:[0-9a-f]{64}', pod['containers'][0]['image']), f'{name}: unexpected image'
    assert not pod['automountServiceAccountToken'] and pod['securityContext']['runAsNonRoot'] and pod['containers'][0]['securityContext']['readOnlyRootFilesystem']
    for d in docs:
        assert re.fullmatch(r'[a-z]([-a-z0-9]*[a-z0-9])?', d['metadata']['name']), f'{name}: {d["metadata"]["name"]} is not a valid Service name'
    config = next(d for d in docs if d['kind'] == 'ConfigMap' and 'config.js' in d['data'])
    run = subprocess.run(['node', '-e', 'const window = {}; eval(require("fs").readFileSync(0, "utf8")); console.log(JSON.stringify(window.GOLDEN_PATH))'], input=config['data']['config.js'], capture_output=True, text=True, check=True)
    return config, json.loads(run.stdout)


# What the game receives must be exactly what was ordered.
config, order = load('order')
want = {'name': 'my-game-x1y2z3', 'namespace': 'demo-system', 'deployment': 'my-game-x1y2z3', 'composition': 'my-game', 'language': 'it', 'team': 'A & <b>"Söhne"</b>', 'difficulty': 'hard', 'company': 'Räder & Co', 'product': '"bikes" <i>', 'time': 'day', 'pet': 'dog', 'pathColor': '#3ec6ff', 'finalMessage': 'Ask us: #platform'}
assert order == want, f'the game would receive {order}'
_, plain = load('plain')
assert plain['composition'] == '' and plain['team'] == 'Team Aurora' and plain['difficulty'] == 'normal', plain
_, digit = load('digit')
assert digit['deployment'] == 'game-2048-game', digit
_, quote = load('quote')
assert quote['team'] == '"\n---\nkind: {{ x }}', quote

for name, text in config['data'].items():
    (site / name).write_text(text + '\n')
for name, data in config['binaryData'].items():
    (site / name).write_bytes(base64.b64decode(data))
for file in FILES.iterdir():
    served = (site / file.name).read_bytes()
    assert served.strip() == file.read_bytes().strip(), f'{file.name} is missing or changed'
for name in re.findall(r'(?:src|href)="([^":]+)"', (site / 'index.html').read_text()) + re.findall(r'url\(([^)]+)\)', (site / 'style.css').read_text()):
    assert (site / name).exists(), f'{name} is used but not served'
size = (work / 'order.yaml').stat().st_size
assert size < 700_000, f'{size} bytes is too close to the 1 MiB limit of a ConfigMap'
print(f'the chart renders what was ordered, and nothing else ({size // 1024} KB)')
