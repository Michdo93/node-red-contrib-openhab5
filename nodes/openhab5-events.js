"use strict";
const { Events, iterSSEEvents } = require("nodejs-openhab-rest-client");
const { zerlegen } = require("./lib/verbindung");

module.exports = function (RED) {
  /** Eigener Ereignisstrom mit frei wählbarem Themenfilter, z. B. Thing-Status. */
  function OpenHAB5EventsNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const themen = (config.topics || "openhab/things/*/statuschanged").trim();
    let aktiv = true;
    let strom = null;

    (async () => {
      let pause = 1000;
      while (aktiv) {
        strom = await new Events(server.client).getEvents(themen);
        if (!aktiv) break;
        if (strom && strom.error) {
          knoten.status({ fill: "red", shape: "ring", text: strom.error });
        } else {
          knoten.status({ fill: "green", shape: "dot", text: themen });
          pause = 1000;
          try {
            for await (const e of iterSSEEvents(strom)) {
              const z = zerlegen(e);
              knoten.send({ topic: e.topic, payload: e.payload, event: z.art, name: z.name,
                type: e.type });
            }
          } catch (fehler) {
            if (aktiv) knoten.status({ fill: "red", shape: "ring", text: String(fehler.message) });
          }
        }
        if (!aktiv) break;
        await new Promise((r) => setTimeout(r, pause));
        pause = Math.min(pause * 2, 30000);
      }
    })();

    knoten.on("close", (done) => {
      aktiv = false;
      if (strom && strom.abort) strom.abort();
      done();
    });
  }
  RED.nodes.registerType("openhab5-events", OpenHAB5EventsNode);
};
