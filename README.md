# node-red-contrib-openhab5

Node-RED nodes for **openHAB 5** (and 4). Item events arrive in real time via Server-Sent Events, commands and updates go through the REST API, and a test node checks items, things, rules and sitemaps with [nodejs-openhab-test-suite](https://github.com/Michdo93/nodejs-openhab-test-suite).

Built on [nodejs-openhab-rest-client](https://github.com/Michdo93/nodejs-openhab-rest-client) – the same client that is available for Python, the browser, Java, C, C++ and C#.

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-☕-yellow)](https://buymeacoffee.com/Michdo93)

![Editor](docs/editor.png)

## Nodes

| Node | Purpose |
|---|---|
| **openhab5-config** | Connection: URL plus API token (or user and password). One shared event stream per connection, reconnects automatically. |
| **openhab5 in** | Emits a message when an item changes, receives a command or is updated. Filter by name, `*` wildcard or list – or by group (`Member of`). Filters for the value (`received command ON`) and for `from`/`to` (`changed from OFF to ON`). Optionally emits the current state on deploy and converts values (`ON` → `true`, `21.5 °C` → `21.5`). |
| **openhab5 thing** | Thing status: `Thing <uid> changed [from] [to]` or `received update [status]`, wildcards allowed. |
| **openhab5 channel** | Trigger channels: `Channel "<uid>" triggered [event]` – buttons, astro events. |
| **openhab5 time** | `Time is <item> [timeOnly] [offset=N]`: fires at the time stored in a DateTime item, reschedules when it changes. |
| **openhab5 system** | `System started` / `System reached start level N`, optionally once on deploy. |
| **openhab5 out** | `sendCommand` or `postUpdate`. `true/false` become `ON/OFF`, `{h,s,b}` becomes an HSB color. |
| **openhab5 get** | Reads state and the full item (label, type, tags, metadata). |
| **openhab5 events** | Own event stream with any topic filter, e.g. `openhab/things/*/statuschanged`. |
| **openhab5 rule** | Run, enable or disable a rule, or read its status. |
| **openhab5 test** | Checks with nodejs-openhab-test-suite: output 1 = passed, output 2 = failed. 16 checks from `doesItemExist` to `testSwitch` and `testRuleExecution`. |

Editor texts and help are available in English and German. Item names are suggested while typing.

## openHAB triggers in Node-RED

| openHAB rule trigger | Node-RED |
|---|---|
| `Item X received command [cmd]` | openhab5 in, event *command*, value `cmd` |
| `Item X received update [state]` | openhab5 in, event *updated*, value `state` |
| `Item X changed [from A] [to B]` | openhab5 in, event *changed*, from `A`, to `B` |
| `Member of G …` | openhab5 in with *Member of* `G` |
| `Time is midnight / noon / 8:00` | core *inject* node, "at a specific time" |
| `Time cron "…"` | *inject* (simple repeats) or `node-red-contrib-cron-plus` |
| `Time is <item> [timeOnly] [offset=N]` | openhab5 time |
| `Thing T received update / changed …` | openhab5 thing |
| `Channel "C" triggered [event]` | openhab5 channel |
| `System started` / `System reached start level N` | openhab5 system |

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
| 05 Trigger | every trigger type: command filter, changed from/to, Member of, thing, channel, time, system |

The examples use the items of [openHAB-Virtual-Smart-Home](https://github.com/Michdo93/openHAB-Virtual-Smart-Home) – a virtual house without hardware.

## Messages

**openhab5 in** sends `msg.topic` (item), `msg.payload` (state or command), `msg.event` (`statechanged`, `command`, `stateupdated`, `initial`), `msg.oldValue`, `msg.group` (with *Member of*) and `msg.openhab` (the raw event).

**openhab5 thing** sends `msg.topic` (thing UID), `msg.payload` (status), `msg.oldValue`, `msg.detail`, `msg.description`. **openhab5 channel** sends `msg.topic` (channel UID) and `msg.payload` (event). **openhab5 time** sends `msg.topic` (item) and `msg.payload` (trigger time). **openhab5 system** sends `msg.payload` (start level).

**openhab5 out** takes the item from the node or `msg.topic`, the value from the node or `msg.payload`, the mode from the node or `msg.mode` (`command`/`update`).

**openhab5 test** sets `msg.payload` to `true`/`false` and `msg.test` to `{ check, target, value, expected, passed, ms }`. Every property can be overridden with `msg.check`, `msg.target`, `msg.value`, `msg.expected`, `msg.timeout`.

## Development

```sh
npm install
npm test                                   # unit tests
OPENHAB_URL=http://localhost:8080 OPENHAB_TOKEN=oh.… npm test   # plus integration tests
```

The integration tests expect [openHAB-Virtual-Smart-Home](https://github.com/Michdo93/openHAB-Virtual-Smart-Home), the items of the book *openHAB & Node-RED* (`gFlur`, `Flur_*`) and two things of the Virtual Device Binding (`org.openhab.binding.virtualdevice`) (`virtualdevice:*:nodered:*`), and they change some of their states.

## Deutsch

Node-RED-Knoten für openHAB 5 (und 4): Item-Ereignisse in Echtzeit per SSE – mit allen Trigger-Arten aus openHAB-Regeln (Item, Member of, Zeit, Thing, Channel, System) –, Befehle und Zustände über die REST-API, Regeln ausführen und Prüfungen mit nodejs-openhab-test-suite. Editor und Hilfe gibt es auf Deutsch und Englisch. Installation über *Palette verwalten* oder `npm install node-red-contrib-openhab5` im Ordner `~/.node-red`.

## Changelog

- **1.1.0** – trigger parity with openHAB rules: value and from/to filters, *Member of*, new nodes `openhab5 thing`, `openhab5 channel`, `openhab5 time`, `openhab5 system`.
- **1.0.0** – first release.

## License

MIT – see [LICENSE](LICENSE).
