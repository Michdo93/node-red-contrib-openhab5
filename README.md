# node-red-contrib-openhab5

Node-RED nodes for **openHAB 5** (and 4). Item events arrive in real time via Server-Sent Events, commands and updates go through the REST API, and a test node checks items, things, rules and sitemaps with [nodejs-openhab-test-suite](https://github.com/Michdo93/nodejs-openhab-test-suite).

Built on [nodejs-openhab-rest-client](https://github.com/Michdo93/nodejs-openhab-rest-client) – the same client that is available for Python, the browser, Java, C, C++ and C#.

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-☕-yellow)](https://buymeacoffee.com/Michdo93)

![Editor](docs/editor.png)

## Nodes

| Node | Purpose |
|---|---|
| **openhab5-config** | Connection: URL plus API token (or user and password). One shared event stream per connection, reconnects automatically. |
| **openhab5 in** | Emits a message when an item changes, receives a command or is updated. Filter by name, `*` wildcard or list. Optionally emits the current state on deploy and converts values (`ON` → `true`, `21.5 °C` → `21.5`). |
| **openhab5 out** | `sendCommand` or `postUpdate`. `true/false` become `ON/OFF`, `{h,s,b}` becomes an HSB color. |
| **openhab5 get** | Reads state and the full item (label, type, tags, metadata). |
| **openhab5 events** | Own event stream with any topic filter, e.g. `openhab/things/*/statuschanged`. |
| **openhab5 rule** | Run, enable or disable a rule, or read its status. |
| **openhab5 test** | Checks with nodejs-openhab-test-suite: output 1 = passed, output 2 = failed. 16 checks from `doesItemExist` to `testSwitch` and `testRuleExecution`. |

Editor texts and help are available in English and German. Item names are suggested while typing.

## Installation

In Node-RED: *Menu → Manage palette → Install → `node-red-contrib-openhab5`*, or on the command line:

```sh
cd ~/.node-red
npm install node-red-contrib-openhab5
```

Requirements: Node-RED 3 or newer, Node.js 18 or newer, openHAB 4 or 5.

## Getting started

1. In openHAB create an API token: *Profile → API Tokens*.
2. Drag an **openhab5 in** node into a flow, add a new openHAB connection with URL and token.
3. Pick an item, connect a debug node, deploy – every change of the item appears in the debug sidebar.

Ready-made flows: *Menu → Import → Examples → node-red-contrib-openhab5*:

| Example | Shows |
|---|---|
| 01 Lampe spiegeln | `in` with initial state and conversion, `out` switches a second item |
| 02 Fenster offen beim Heizen | `in` with wildcard, `get`, function node |
| 03 Gesundheitscheck | `test` every minute: item exists, rule active |
| 04 Thing-Status | `events` with a thing topic filter |

The examples use the items of [openHAB-Virtual-Smart-Home](https://github.com/Michdo93/openHAB-Virtual-Smart-Home) – a virtual house without hardware.

## Messages

**openhab5 in** sends `msg.topic` (item), `msg.payload` (state or command), `msg.event` (`statechanged`, `command`, `stateupdated`, `initial`), `msg.oldValue` and `msg.openhab` (the raw event).

**openhab5 out** takes the item from the node or `msg.topic`, the value from the node or `msg.payload`, the mode from the node or `msg.mode` (`command`/`update`).

**openhab5 test** sets `msg.payload` to `true`/`false` and `msg.test` to `{ check, target, value, expected, passed, ms }`. Every property can be overridden with `msg.check`, `msg.target`, `msg.value`, `msg.expected`, `msg.timeout`.

## Development

```sh
npm install
npm test                                   # unit tests
OPENHAB_URL=http://localhost:8080 OPENHAB_TOKEN=oh.… npm test   # plus integration tests
```

The integration tests expect [openHAB-Virtual-Smart-Home](https://github.com/Michdo93/openHAB-Virtual-Smart-Home) and change some of its items.

## Deutsch

Node-RED-Knoten für openHAB 5 (und 4): Item-Ereignisse in Echtzeit per SSE, Befehle und Zustände über die REST-API, Regeln ausführen und Prüfungen mit nodejs-openhab-test-suite. Editor und Hilfe gibt es auf Deutsch und Englisch. Installation über *Palette verwalten* oder `npm install node-red-contrib-openhab5` im Ordner `~/.node-red`.

## License

MIT – see [LICENSE](LICENSE).
