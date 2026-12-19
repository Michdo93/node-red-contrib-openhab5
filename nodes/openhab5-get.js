"use strict";
const { Items } = require("nodejs-openhab-rest-client");
const { alsWert } = require("./lib/werte");
const { kurz } = require("./lib/status");

module.exports = function (RED) {
  function OpenHAB5GetNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const items = new Items(server.client);
    const umwandeln = config.convert === true || config.convert === "true";

    knoten.on("input", async (msg, send, done) => {
      const name = config.item || (typeof msg.item === "string" ? msg.item : null) || msg.topic;
      if (!name) return done(new Error("Kein Item: im Knoten eintragen oder msg.topic setzen"));
      const item = await items.getItem(name);
      if (item && item.error) {
        knoten.status({ fill: "red", shape: "ring", text: kurz(item.error) });
        return done(new Error(`${name}: ${item.error}`));
      }
      knoten.status({ fill: "green", shape: "dot", text: kurz(`${name}: ${item.state}`) });
      msg.topic = name;
      msg.payload = alsWert(item.state, item.type && item.type.startsWith("Number") ? "Decimal" : null,
        umwandeln);
      msg.item = item;
      send(msg);
      done();
    });
  }
  RED.nodes.registerType("openhab5-get", OpenHAB5GetNode);
};
