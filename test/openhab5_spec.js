"use strict";
// Integrationstests gegen ein echtes openHAB mit openHAB-Virtual-Smart-Home.
// Laufen nur, wenn OPENHAB_URL und OPENHAB_TOKEN gesetzt sind.
const assert = require("assert");
const helper = require("node-red-node-test-helper");
const knoten = require("../nodes/openhab5.js");
const { OpenHABClient, Items } = require("nodejs-openhab-rest-client");

const URL = process.env.OPENHAB_URL;
const TOKEN = process.env.OPENHAB_TOKEN;
const SCHALTER = "Wohnzimmer_Deckenlampe_Schalter";
const DIMMER = "Wohnzimmer_Deckenlampe_Helligkeit";

helper.init(require.resolve("node-red"));

function flow(...rest) {
  return [{ id: "s", type: "openhab5-config", url: URL }, ...rest,
    { id: "h", type: "helper" }, { id: "h2", type: "helper" }];
}
const zugang = { s: { token: TOKEN } };
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

(URL && TOKEN ? describe : describe.skip)("openHAB 5 (Integration)", function () {
  this.timeout(30000);
  const items = new Items(new OpenHABClient(URL, null, null, TOKEN));

  beforeEach(function (done) { helper.startServer(done); });
  afterEach(async () => { await helper.unload(); await new Promise((r) => helper.stopServer(r)); });

  it("lädt alle Knoten", async function () {
    await helper.load(knoten, flow(
      { id: "i", type: "openhab5-in", server: "s", item: SCHALTER },
      { id: "o", type: "openhab5-out", server: "s", item: SCHALTER },
      { id: "g", type: "openhab5-get", server: "s", item: SCHALTER },
      { id: "e", type: "openhab5-events", server: "s", topics: "openhab/things/*" },
      { id: "r", type: "openhab5-rule", server: "s", rule: "virtuelles_haus-2" },
      { id: "t", type: "openhab5-test", server: "s", check: "itemExists", target: SCHALTER },
      { id: "th", type: "openhab5-thing", server: "s", thing: "*" },
      { id: "c", type: "openhab5-channel", server: "s", channel: "*" },
      { id: "z", type: "openhab5-time", server: "s", item: "Haus_Uhrzeit", timeonly: true },
      { id: "y", type: "openhab5-system", server: "s" }), zugang);
    for (const id of ["i", "o", "g", "e", "r", "t", "th", "c", "z", "y"]) assert.ok(helper.getNode(id), id);
  });

  it("out sendet einen Befehl, in meldet die Änderung", async function () {
    await items.sendCommand(SCHALTER, "OFF");
    await warte(500);
    await helper.load(knoten, flow(
      { id: "i", type: "openhab5-in", server: "s", item: SCHALTER, eventtype: "statechanged",
        convert: true, wires: [["h"]] },
      { id: "o", type: "openhab5-out", server: "s", item: SCHALTER, wires: [["h2"]] }), zugang);
    const empfangen = new Promise((ok) => helper.getNode("h").on("input", ok));
    await warte(1500); // Ereignisstrom steht
    helper.getNode("o").receive({ payload: true });
    const msg = await empfangen;
    assert.strictEqual(msg.topic, SCHALTER);
    assert.strictEqual(msg.payload, true);
    assert.strictEqual(msg.oldValue, false);
    assert.strictEqual(await items.getItemState(SCHALTER), "ON");
  });

  it("in mit Platzhalter und Befehlen, get liest den Zustand", async function () {
    await helper.load(knoten, flow(
      { id: "i", type: "openhab5-in", server: "s", item: "Wohnzimmer_Deckenlampe_*",
        eventtype: "command", wires: [["h"]] },
      { id: "g", type: "openhab5-get", server: "s", convert: true, wires: [["h2"]] }), zugang);
    const befehl = new Promise((ok) => helper.getNode("h").on("input", ok));
    await warte(1500);
    await items.sendCommand(DIMMER, "35");
    const msg = await befehl;
    assert.deepStrictEqual([msg.topic, msg.payload, msg.event], [DIMMER, "35", "command"]);
    const gelesen = new Promise((ok) => helper.getNode("h2").on("input", ok));
    helper.getNode("g").receive({ topic: DIMMER });
    const g = await gelesen;
    assert.strictEqual(g.payload, 35);
    assert.strictEqual(g.item.type, "Dimmer");
  });

  it("initial gibt den aktuellen Zustand beim Deploy aus", async function () {
    await items.sendCommand(SCHALTER, "ON");
    await warte(500);
    const p = helper.load(knoten, flow(
      { id: "i", type: "openhab5-in", server: "s", item: SCHALTER, initial: true,
        wires: [["h"]] }), zugang);
    await p;
    const msg = await new Promise((ok) => helper.getNode("h").on("input", ok));
    assert.deepStrictEqual([msg.payload, msg.event], ["ON", "initial"]);
  });

  it("out meldet Fehler bei unbekanntem Item", async function () {
    await helper.load(knoten, flow(
      { id: "o", type: "openhab5-out", server: "s", item: "Gibt_es_nicht" }), zugang);
    const o = helper.getNode("o");
    const fehler = new Promise((ok) => o.on("call:error", ok));
    o.receive({ payload: "ON" });
    const aufruf = await fehler;
    assert.match(String(aufruf.args[0]), /Gibt_es_nicht/);
  });

  it("rule liest den Status und führt eine Regel aus", async function () {
    await helper.load(knoten, flow(
      { id: "r", type: "openhab5-rule", server: "s", action: "status", wires: [["h"]] },
      { id: "r2", type: "openhab5-rule", server: "s", action: "run", wires: [["h2"]] }), zugang);
    const status = new Promise((ok) => helper.getNode("h").on("input", ok));
    helper.getNode("r").receive({ topic: "virtuelles_haus-2" });
    const s = await status;
    assert.strictEqual(s.payload.uid, "virtuelles_haus-2");
    assert.ok(["IDLE", "RUNNING"].includes(s.payload.status));
    const lauf = new Promise((ok) => helper.getNode("h2").on("input", ok));
    helper.getNode("r2").receive({ topic: "virtuelles_haus-2" });
    assert.ok(!(await lauf).payload.error);
  });

  it("test: bestanden an Ausgang 1, nicht bestanden an Ausgang 2", async function () {
    await helper.load(knoten, flow(
      { id: "t", type: "openhab5-test", server: "s", check: "itemType", target: SCHALTER,
        value: "Switch", wires: [["h"], ["h2"]] }), zugang);
    const gut = new Promise((ok) => helper.getNode("h").on("input", ok));
    helper.getNode("t").receive({});
    assert.strictEqual((await gut).payload, true);
    const schlecht = new Promise((ok) => helper.getNode("h2").on("input", ok));
    helper.getNode("t").receive({ value: "Dimmer" });
    assert.strictEqual((await schlecht).payload, false);
  });

  it("test: testSwitch schaltet, prüft und stellt zurück", async function () {
    await items.sendCommand(SCHALTER, "OFF");
    await warte(500);
    await helper.load(knoten, flow(
      { id: "t", type: "openhab5-test", server: "s", check: "testSwitch", target: SCHALTER,
        value: "ON", expected: "ON", timeout: 5, wires: [["h"], ["h2"]] }), zugang);
    const gut = new Promise((ok) => helper.getNode("h").on("input", ok));
    helper.getNode("t").receive({});
    const m = await gut;
    assert.strictEqual(m.test.passed, true);
    await warte(800);
    assert.strictEqual(await items.getItemState(SCHALTER), "OFF");
  });

  it("events liefert Thing- oder Item-Ereignisse mit eigenem Filter", async function () {
    await helper.load(knoten, flow(
      { id: "e", type: "openhab5-events", server: "s",
        topics: `openhab/items/${DIMMER}/statechanged`, wires: [["h"]] }), zugang);
    const ereignis = new Promise((ok) => helper.getNode("h").on("input", ok));
    await warte(1500);
    await items.sendCommand(DIMMER, "60");
    const m = await ereignis;
    assert.strictEqual(m.type, "ItemStateChangedEvent");
    assert.strictEqual(m.payload.value, "60");
  });
});
