# The Golden Path

A small role-playing game about Krateo that runs in the browser, packaged as a Helm chart. It is made to be the service that readers order in the [Krateo quickstart](https://krateo-platformops.github.io/krateo-docs/next/get-started/quickstart).

The help desk is serving number 37, and Dana, who needs a web shop, has number 4,812. You take the request up through the office building yourself, and the line on the floor behind you turns to gold. Each of the six floors stands for something a platform does: a request, blueprints, access, policies, costs and clouds. On the roof you meet a controller that repairs what drifts.

The goal is to open the shop before the holidays. Every floor gives one approval, every mistake costs days, and at zero the holidays start without the shop.

The game takes about 10 minutes, in English or Italian, with keyboard, mouse or touch. It is plain HTML, CSS and JavaScript in a ConfigMap, served by an unprivileged nginx. There is no image to build, and the page loads nothing from outside the cluster.

## Values

Every value is a field in the order form, and all of them have a default.

| Value | Default | What it does |
|---|---|---|
| `language` | `auto` | `en`, `it`, or `auto` for the language of the player's browser. Players can switch at any time |
| `team` | `Team Aurora` | The team that needs a web shop, up to 24 characters |
| `difficulty` | `normal` | How much time there is: `easy` 30 days, `normal` 20, `hard` 14 |
| `company.name` | `Sunny Feet` | The name on the wall of the lobby and on the roof, up to 20 characters |
| `company.product` | `shoes` | What the web shop sells, up to 30 characters |
| `office.time` | `evening` | `evening` or `day` |
| `office.pet` | `cat` | Who follows you through the building: `cat`, `dog`, `robot` or `none` |
| `office.pathColor` | `#ffb52e` | Color of the golden path, as `#rrggbb` |
| `finalMessage` | empty | What your platform team wants to tell people at the end, up to 200 characters |

The web server's image is fixed in the chart on purpose: as a value, it would let everybody who may order the game run any image. Progress is saved in the player's browser.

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

When it is `Ready`, order the game in the portal, or with [examples/golden-path.yaml](examples/golden-path.yaml). The first screen then shows the order as it is in the cluster.

Use the newest version from [Releases](https://github.com/krateo-platformops/golden-path/tags). The API version follows it: chart 1.0.1 serves `composition.krateo.io/v1-0-1`.

## Use it with Helm

```sh
helm install my-game oci://ghcr.io/krateo-platformops/charts/golden-path \
  --version 1.0.0 --namespace golden-path --create-namespace --set difficulty=hard
kubectl port-forward --namespace golden-path service/my-game 8080:80
```

Then open http://localhost:8080. The connection ends when the pod is replaced, for example after a change of the values: run the command again.

## Change the game

Everything is in [chart/files](chart/files), and there is no build step. To try a change, open `index.html` in a browser: without an order, the first screen lets you choose the settings.

| File | What it holds |
|---|---|
| `text.js` | Every sentence, once per language. To add a language, add a block with the same keys, and its code to `language` in the schema |
| `rules.js` | The numbers: days, costs, and the puzzle of the old server |
| `world.js` | The building: floors, furniture, lifts, and who stands where |
| `art.js` | All drawing |
| `play.js` | The story, puzzles and sound |

The tests check that the languages match, that the map can be walked, that the puzzles reward thinking, and that no value of the chart can add anything to what it installs. Then a robot plays the installed game in a cluster with the strictest pod rules: by keyboard only, by touch, in small windows and with damaged saves.

```sh
node tests/text.mjs && node tests/map.mjs && node tests/rules.mjs -v
tests/render.sh /tmp/site
npm install --no-save playwright@1.66.1 && npx playwright install chromium
tests/cluster.sh /tmp/pictures
```

## Release

Push a tag such as `1.0.1`. The `release-oci` workflow runs all tests, sets that version in the chart and in [compositiondefinition.yaml](compositiondefinition.yaml), and publishes the chart to `oci://ghcr.io/krateo-platformops/charts/golden-path`. A published version can't be changed: fix forward with a new tag.

## License

Apache License 2.0. The fonts are under the SIL Open Font License 1.1, see [FONTS-LICENSE.txt](chart/files/FONTS-LICENSE.txt).
