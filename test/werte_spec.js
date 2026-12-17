"use strict";
// Unit-Tests ohne openHAB: Umwandlung von Werten und Zerlegen von Ereignissen
const assert = require("assert");
const { alsBefehl, alsWert } = require("../nodes/lib/werte");
const { zerlegen, passt } = require("../nodes/lib/verbindung");

describe("Werte", function () {
  it("wandelt Node-RED-Werte in Befehle", function () {
    assert.strictEqual(alsBefehl(true), "ON");
    assert.strictEqual(alsBefehl(false), "OFF");
    assert.strictEqual(alsBefehl(42), "42");
    assert.strictEqual(alsBefehl(0), "0");
    assert.strictEqual(alsBefehl({ h: 120, s: 100, b: 50 }), "120,100,50");
    assert.strictEqual(alsBefehl(null), null);
  });
  it("wandelt Zustände auf Wunsch in JavaScript-Werte", function () {
    assert.strictEqual(alsWert("ON", "OnOff", true), true);
    assert.strictEqual(alsWert("CLOSED", "OpenClosed", true), false);
    assert.strictEqual(alsWert("21.5 °C", "Quantity", true), 21.5);
    assert.strictEqual(alsWert("0", "Percent", true), 0);
    assert.strictEqual(alsWert("NULL", null, true), null);
    assert.strictEqual(alsWert("120,100,50", "HSB", true), "120,100,50");
    assert.strictEqual(alsWert("ON", "OnOff", false), "ON");
  });
});

describe("Ereignisse", function () {
  it("zerlegt Item- und Gruppenereignisse", function () {
    const e = zerlegen({ topic: "openhab/items/Licht/statechanged", type: "ItemStateChangedEvent",
      payload: { type: "OnOff", value: "ON", oldType: "OnOff", oldValue: "OFF" } });
    assert.deepStrictEqual([e.bereich, e.name, e.gruppe, e.art, e.wert, e.alterWert],
      ["items", "Licht", null, "statechanged", "ON", "OFF"]);
    const g = zerlegen({ topic: "openhab/items/gLichter/Licht/statechanged", payload: { value: "ON" } });
    assert.deepStrictEqual([g.name, g.gruppe], ["Licht", "gLichter"]);
    const t = zerlegen({ topic: "openhab/things/astro:sun:x/statuschanged",
      payload: [{ status: "ONLINE" }] });
    assert.strictEqual(t.bereich, "things");
  });
  it("prüft Item-Filter mit Platzhaltern und Listen", function () {
    assert.ok(passt("", "egal"));
    assert.ok(passt("Wohnzimmer_*", "Wohnzimmer_Licht"));
    assert.ok(!passt("Wohnzimmer_*", "Kueche_Licht"));
    assert.ok(passt("A, Kueche_*", "Kueche_Licht"));
    assert.ok(!passt("Licht", "Licht2"));
  });
});
