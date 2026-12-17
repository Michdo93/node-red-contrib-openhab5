"use strict";
const { Items } = require("nodejs-openhab-rest-client");
const { passt } = require("./lib/verbindung");
const { alsWert } = require("./lib/werte");
const { statusVerfolgen, kurz } = require("./lib/status");

module.exports = function (RED) {
  function OpenHAB5InNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const verbindung = server.verbindung;
    const muster = (config.item || "").trim();
    const arten = config.eventtype === "all" ? null : (config.eventtype || "statechanged");
    const umwandeln = config.convert === true || config.convert === "true";
    const ausGruppen = config.groupevents === true || config.groupevents === "true";

    const statusAus = statusVerfolgen(knoten, verbindung);

    function senden(name, art, wert, werttyp, alterWert, roh) {
      knoten.letzterText = kurz(`${name}: ${wert}`);
      knoten.status({ fill: "green", shape: "dot", text: knoten.letzterText });
      knoten.send({
        topic: name,
        payload: alsWert(wert, werttyp, umwandeln),
        event: art,
        oldValue: oldValueOrUndefined(alterWert, werttyp),
        openhab: roh
      });
    }

    function oldValueOrUndefined(alterWert, werttyp) {
      return alterWert === undefined ? undefined : alsWert(alterWert, werttyp, umwandeln);
    }

    const aufEreignis = (e) => {
      if (e.bereich !== "items") return;
      if (e.gruppe && !ausGruppen) return;
      if (arten && e.art !== arten) return;
      if (!passt(muster, e.name)) return;
      senden(e.name, e.art, e.wert, e.werttyp, e.alterWert, e.roh);
    };
    verbindung.on("ereignis", aufEreignis);
    verbindung.anmelden();

    // Auf Wunsch beim Start den aktuellen Zustand ausgeben
    if (config.initial === true || config.initial === "true") {
      setTimeout(async () => {
        const items = new Items(server.client);
        if (muster && !muster.includes("*") && !muster.includes(",")) {
          const zustand = await items.getItemState(muster);
          if (typeof zustand === "string") senden(muster, "initial", zustand, null);
          else knoten.warn(`Item ${muster}: ${zustand.error}`);
        } else {
          const liste = await items.getItems({ fields: "name,state" });
          if (Array.isArray(liste)) {
            for (const i of liste) if (passt(muster, i.name)) senden(i.name, "initial", i.state, null);
          }
        }
      }, 500);
    }

    knoten.on("close", (done) => {
      verbindung.removeListener("ereignis", aufEreignis);
      statusAus();
      verbindung.abmelden();
      done();
    });
  }
  RED.nodes.registerType("openhab5-in", OpenHAB5InNode);
};
