"use strict";
const { Items } = require("nodejs-openhab-rest-client");
const { alsBefehl } = require("./lib/werte");
const { kurz } = require("./lib/status");

module.exports = function (RED) {
  function OpenHAB5OutNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const items = new Items(server.client);

    knoten.on("input", async (msg, send, done) => {
      const name = config.item || (typeof msg.item === "string" ? msg.item : null) || msg.topic;
      const modus = msg.mode || config.mode || "command";
      const wert = config.payload ? config.payload : alsBefehl(msg.payload);
      if (!name) return done(new Error("Kein Item: im Knoten eintragen oder msg.topic setzen"));
      if (wert === null) return done(new Error("msg.payload ist leer"));
      const quelle = config.source || "node-red";
      const ergebnis = modus === "update"
        ? await items.postUpdate(name, wert, quelle)
        : await items.sendCommand(name, wert, quelle);
      if (ergebnis && ergebnis.error) {
        knoten.status({ fill: "red", shape: "ring", text: kurz(ergebnis.error) });
        return done(new Error(`${name} ← ${wert}: ${ergebnis.error}`));
      }
      knoten.status({ fill: "green", shape: "dot", text: kurz(`${name} ← ${wert}`) });
      msg.openhab = { item: name, mode: modus, value: wert, result: ergebnis };
      send(msg);
      done();
    });
  }
  RED.nodes.registerType("openhab5-out", OpenHAB5OutNode);
};
