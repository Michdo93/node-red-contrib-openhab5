"use strict";
const { Events, iterSSEEvents } = require("nodejs-openhab-rest-client");

module.exports = function (RED) {
  /** System-Trigger: "System reached start level N" bzw. "System started" (Startlevel 100). */
  function OpenHAB5SystemNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const stufe = Number(config.startlevel) || 100;
    const beimStart = config.ondeploy === true || config.ondeploy === "true";
    let aktiv = true;
    let strom = null;
    let erreicht = false;

    function melden(level, ereignis) {
      knoten.status({ fill: "green", shape: "dot", text: `Startlevel ${level}` });
      knoten.send({ topic: "openhab/system/startlevel", payload: level, event: ereignis });
    }

    (async () => {
      let ersterVersuch = true;
      while (aktiv) {
        strom = await new Events(server.client).getEvents("openhab/system/*");
        if (!aktiv) break;
        if (strom && strom.error) {
          knoten.status({ fill: "red", shape: "ring", text: "openHAB nicht erreichbar" });
          erreicht = false;
        } else {
          // Beim Deploy: läuft openHAB schon, gilt das wie "System started" in einer Rule
          if (ersterVersuch && beimStart) melden(100, "deploy");
          knoten.status({ fill: "green", shape: "ring", text: "wartet auf Systemstart" });
          try {
            for await (const e of iterSSEEvents(strom)) {
              const level = e.payload && e.payload.startlevel;
              if (typeof level !== "number") continue;
              if (level < stufe) { erreicht = false; continue; }
              if (!erreicht) { erreicht = true; melden(level, "startlevel"); }
            }
          } catch (fehler) { /* Abbruch: neu verbinden */ }
        }
        ersterVersuch = false;
        // während eines Neustarts kurz und gleichmäßig nachfragen, sonst geht Level 100 verloren
        await new Promise((r) => setTimeout(r, 1000));
      }
    })();

    knoten.on("close", (done) => {
      aktiv = false;
      if (strom && strom.abort) strom.abort();
      done();
    });
  }
  RED.nodes.registerType("openhab5-system", OpenHAB5SystemNode);
};
