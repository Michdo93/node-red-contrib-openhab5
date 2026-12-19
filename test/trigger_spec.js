"use strict";
// Trigger wie in openHAB-Regeln (Version 1.1): Filter, Member of, Things, Channels, Zeit.
// Integration gegen ein echtes openHAB mit Virtual Device Binding (Things *:nodered:*).
const assert = require("assert");
const helper = require("node-red-node-test-helper");
const knoten = require("../nodes/openhab5.js");
const { OpenHABClient, Items, Things } = require("nodejs-openhab-rest-client");
const { zerlegen } = require("../nodes/lib/verbindung");
const { naechsterZeitpunkt } = require("../nodes/openhab5-time");

const URL = process.env.OPENHAB_URL;
const TOKEN = process.env.OPENHAB_TOKEN;
helper.init(require.resolve("node-red"));
const flow = (...rest) => [{ id: "s", type: "openhab5-config", url: URL }, ...rest,
  { id: "h", type: "helper" }];
const zugang = { s: { token: TOKEN } };
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
function sammeln(id) {
  const liste = [];
  helper.getNode(id).on("input", (m) => liste.push(m));
  return liste;
}

describe("Zeitberechnung (ohne openHAB)", function () {
  it("timeOnly plant für heute oder morgen, Versatz verschiebt", function () {
    const jetzt = new Date("2026-12-19T10:00:00");
    const z1 = naechsterZeitpunkt("2020-01-01T11:30:00", true, 0, jetzt);
    assert.strictEqual(z1.getHours() * 60 + z1.getMinutes(), 690);
    assert.strictEqual(z1.getDate(), 19);
    const z2 = naechsterZeitpunkt("2020-01-01T09:00:00", true, 0, jetzt);
    assert.strictEqual(z2.getDate(), 20);
    const z3 = naechsterZeitpunkt("2026-12-19T10:10:00", false, -300, jetzt);
    assert.strictEqual(z3.getMinutes(), 5);
    assert.strictEqual(naechsterZeitpunkt("2026-12-19T09:00:00", false, 0, jetzt), null);
    assert.strictEqual(naechsterZeitpunkt("UNDEF", false, 0, jetzt), null);
  });
});

(URL && TOKEN ? describe : describe.skip)("Trigger (Integration)", function () {
  this.timeout(30000);
  const client = new OpenHABClient(URL, null, null, TOKEN);
  const items = new Items(client);
  const things = new Things(client);

  beforeEach(function (done) { helper.startServer(done); });
  afterEach(async () => { await helper.unload(); await new Promise((r) => helper.stopServer(r)); });

  it("received command ON filtert andere Befehle", async function () {
    await helper.load(knoten, flow({ id: "i", type: "openhab5-in", server: "s",
      item: "Flur_Licht", eventtype: "command", value: "ON", wires: [["h"]] }), zugang);
    const m = sammeln("h");
    await warte(1500);
    await items.sendCommand("Flur_Licht", "OFF");
    await items.sendCommand("Flur_Licht", "ON");
    await warte(1000);
    assert.deepStrictEqual(m.map((x) => x.payload), ["ON"]);
  });

  it("changed from OFF to ON", async function () {
    await items.postUpdate("Flur_Bewegung", "OFF");
    await helper.load(knoten, flow({ id: "i", type: "openhab5-in", server: "s",
      item: "Flur_Bewegung", eventtype: "statechanged", from: "OFF", to: "ON",
      wires: [["h"]] }), zugang);
    const m = sammeln("h");
    await warte(1500);
    for (const v of ["ON", "OFF", "ON"]) { await items.postUpdate("Flur_Bewegung", v); await warte(300); }
    await warte(800);
    assert.strictEqual(m.length, 2);
    assert.ok(m.every((x) => x.payload === "ON" && x.oldValue === "OFF"));
  });

  it("Member of gFlur received command", async function () {
    await helper.load(knoten, flow({ id: "i", type: "openhab5-in", server: "s",
      memberof: "gFlur", eventtype: "command", wires: [["h"]] }), zugang);
    const m = sammeln("h");
    await warte(1500);
    await items.sendCommand("Flur_Licht", "OFF");
    await items.sendCommand("Flur_Dimmer", "30");
    await items.sendCommand("Wohnzimmer_Deckenlampe_Schalter", "OFF"); // kein Mitglied
    await warte(1000);
    assert.deepStrictEqual(m.map((x) => [x.topic, x.group]),
      [["Flur_Licht", "gFlur"], ["Flur_Dimmer", "gFlur"]]);
  });

  it("Thing changed to UNINITIALIZED und zurück zu ONLINE", async function () {
    const uid = "virtualdevice:plug:nodered:kaffeemaschine";
    await helper.load(knoten, flow({ id: "t", type: "openhab5-thing", server: "s",
      thing: "virtualdevice:*:nodered:*", eventtype: "statuschanged", wires: [["h"]] }), zugang);
    const m = sammeln("h");
    await warte(1500);
    await things.setThingStatus(uid, false);
    await warte(1500);
    await things.setThingStatus(uid, true);
    await warte(2500);
    const s = m.filter((x) => x.topic === uid).map((x) => `${x.oldValue}>${x.payload}`);
    assert.ok(s.includes("ONLINE>UNINITIALIZED"), s.join(" "));
    assert.ok(s.some((x) => x.endsWith(">ONLINE")), s.join(" "));
  });

  it("Time is <item> löst zur Zeit im DateTime-Item aus", async function () {
    const ziel = new Date(Date.now() + 4000);
    await items.postUpdate("Kueche_Backofen_Ende", ziel.toISOString());
    await helper.load(knoten, flow({ id: "z", type: "openhab5-time", server: "s",
      item: "Kueche_Backofen_Ende", wires: [["h"]] }), zugang);
    const msg = await new Promise((ok) => helper.getNode("h").on("input", ok));
    assert.ok(Math.abs(Date.now() - ziel.getTime()) < 1500);
    assert.strictEqual(msg.topic, "Kueche_Backofen_Ende");
  });

  it("get → out: msg.item (Objekt) stört das Ziel aus msg.topic nicht", async function () {
    await items.postUpdate("Flur_Helligkeit", "10");
    await helper.load(knoten, flow(
      { id: "g", type: "openhab5-get", server: "s", convert: true, wires: [["o"]] },
      { id: "o", type: "openhab5-out", server: "s", mode: "update", payload: "77", wires: [["h"]] }),
    zugang);
    const fertig = new Promise((ok) => helper.getNode("h").on("input", ok));
    helper.getNode("g").receive({ topic: "Flur_Helligkeit" });
    await fertig;
    await warte(500);
    assert.strictEqual(await items.getItemState("Flur_Helligkeit"), "77");
  });

  it("System started: beim Deploy, wenn openHAB schon läuft", async function () {
    await helper.load(knoten, flow({ id: "y", type: "openhab5-system", server: "s",
      startlevel: 100, ondeploy: true, wires: [["h"]] }), zugang);
    const msg = await new Promise((ok) => helper.getNode("h").on("input", ok));
    assert.deepStrictEqual([msg.payload, msg.event], [100, "deploy"]);
  });

  it("Channel triggered (simuliertes Ereignis aus dem Eventstream)", async function () {
    await helper.load(knoten, flow({ id: "c", type: "openhab5-channel", server: "s",
      channel: "astro:sun:home:*", event: "START", wires: [["h"]] }), zugang);
    const m = sammeln("h");
    const v = helper.getNode("s").verbindung;
    const e = (ev) => zerlegen({ topic: "openhab/channels/astro:sun:home:rise#event/triggered",
      type: "ChannelTriggeredEvent", payload: { event: ev, channel: "astro:sun:home:rise#event" } });
    v.emit("ereignis", e("END"));
    v.emit("ereignis", e("START"));
    await warte(300);
    assert.deepStrictEqual(m.map((x) => [x.topic, x.payload]), [["astro:sun:home:rise#event", "START"]]);
  });
});
