# The Golden Path

A small role-playing game about Krateo that runs in the browser, packaged as a Helm chart. It is made to be the service that readers order in the [Krateo quickstart](https://krateo-platformops.github.io/krateo-docs/next/get-started/quickstart).

Dana needs a web shop, and the ticket office is serving number 37 of 4,812. You carry the request to the cloud yourself, and the road behind you turns to gold. Each of the six stops stands for something a platform does: blueprints, access, policies, costs, clouds, and a controller that repairs what drifts. The game takes about 8 minutes, in English or Italian, with keyboard, mouse or touch.

The game is plain HTML, CSS and JavaScript in a ConfigMap, served by an unprivileged nginx. There is no image to build, and the page loads nothing from outside the cluster.

## Values

| Value | Default | What it does |
|---|---|---|
| `language` | `auto` | `en`, `it`, or `auto` for the language of the player's browser. Players can switch at any time |
| `team` | `Team Aurora` | The team that needs a web shop |
| `difficulty` | `normal` | How hard monsters hit: `easy`, `normal` or `hard` |
| `pathColor` | `#ffb52e` | Color of the finished path, as `#rrggbb` |
| `image.repository`, `image.digest` | nginx-unprivileged | The web server, pinned by digest |

The first screen shows the order as it is in the cluster. Progress is saved in the player's browser.

## Use it with Krateo

Register the chart with a CompositionDefinition:

```yaml
apiVersion: core.krateo.io/v1alpha1
kind: CompositionDefinition
metadata:
  name: golden-path
  namespace: demo-system
spec:
  chart:
    url: oci://ghcr.io/krateo-platformops/charts/golden-path
    version: 1.0.0
```

When it is `Ready`, order the game in the portal, or with [examples/golden-path.yaml](examples/golden-path.yaml).

## Use it with Helm

```sh
helm install my-game oci://ghcr.io/krateo-platformops/charts/golden-path \
  --version 1.0.0 --namespace golden-path --create-namespace --set difficulty=hard
kubectl port-forward --namespace golden-path service/my-game 8080:80
```

Then open http://localhost:8080.

## Change the game

Everything is in [chart/files](chart/files), and there is no build step. To try a change, open `index.html` in a browser: without an order, the first screen lets you choose the settings.

| File | What it holds |
|---|---|
| `text.js` | Every word, once per language. To add a language, add a block with the same keys, and its code to `language` in the schema |
| `world.js` | The map, and who stands where |
| `art.js` | All drawing |
| `play.js` | The story, puzzles, fights and sound |

The tests check that the languages match and that the map can be walked. A robot then plays the rendered game to the end:

```sh
node tests/text.mjs && node tests/map.mjs
tests/render.sh /tmp/site
npm install --no-save playwright@1.66.1 && npx playwright install chromium
mkdir -p /tmp/pictures && node tests/play.mjs /tmp/site /tmp/pictures
```

## Release

Push a tag such as `1.0.1`. The `release-oci` workflow sets that version in the chart and in [compositiondefinition.yaml](compositiondefinition.yaml), and publishes the chart to `oci://ghcr.io/krateo-platformops/charts/golden-path`. A published version can't be changed: fix forward with a new tag.

## License

Apache License 2.0. The fonts are under the SIL Open Font License 1.1, see [FONTS-LICENSE.txt](chart/files/FONTS-LICENSE.txt).
