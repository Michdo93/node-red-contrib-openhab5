"use strict";
const { Items } = require("nodejs-openhab-rest-client");
const { statusVerfolgen } = require("./lib/status");

/** Nächster Zeitpunkt aus einem DateTime-Zustand, wie "Time is <item> [timeOnly] [offset=N]". */
function naechsterZeitpunkt(zustand, nurUhrzeit, versatz, jetzt = new Date()) {
  const d = new Date(String(zustand));
  if (Number.isNaN(d.getTime())) return null;
  let ziel;
  if (nurUhrzeit) {
    ziel = new Date(jetzt);
    ziel.setHours(d.getHours(), d.getMinutes(), d.getSeconds(), 0);
    ziel = new Date(ziel.getTime() + versatz * 1000);
    if (ziel <= jetzt) ziel = new Date(ziel.getTime() + 24 * 3600 * 1000);
  } else {
    ziel = new Date(d.getTime() + versatz * 1000);
    if (ziel <= jetzt) return null;
  }
  return ziel;
}

module.exports = function (RED) {
  function OpenHAB5TimeNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const verbindung = server.verbindung;
    const item = (config.item || "").trim();
    const nurUhrzeit = config.timeonly === true || config.timeonly === "true";
    const versatz = Number(config.offset) || 0;
    let timer = null;
    let zustand = null;
    const statusAus = statusVerfolgen(knoten, verbindung);

    function planen() {
      clearTimeout(timer);
      timer = null;
      const ziel = zustand && naechsterZeitpunkt(zustand, nurUhrzeit, versatz);
      if (!ziel) {
        knoten.letzterText = "kein Zeitpunkt";
        knoten.status({ fill: "grey", shape: "ring", text: knoten.letzterText });
        return;
      }
      const hh = ziel.toLocaleTimeString("de-DE");
      knoten.letzterText = (ziel.toDateString() === new Date().toDateString() ? "" :
        ziel.toLocaleDateString("de-DE") + " ") + hh;
      knoten.status({ fill: "blue", shape: "dot", text: knoten.letzterText });
      // setTimeout kann höchstens rund 24,8 Tage warten – dann neu planen
      const warten = Math.min(ziel.getTime() - Date.now(), 2 ** 31 - 1);
      timer = setTimeout(() => {
        if (Date.now() + 500 >= ziel.getTime()) {
          knoten.send({ topic: item, payload: ziel.toISOString(), event: "time",
            state: zustand });
        }
        setTimeout(planen, 1000);
      }, warten);
    }

    const aufEreignis = (e) => {
      if (e.bereich !== "items" || e.name !== item) return;
      if (e.art !== "statechanged" && e.art !== "stateupdated") return;
      if (e.art === "stateupdated" && e.wert === zustand) return;
      zustand = e.wert;
      planen();
    };
    verbindung.on("ereignis", aufEreignis);
    verbindung.anmelden();
    setTimeout(async () => {
      const s = await new Items(server.client).getItemState(item);
      if (typeof s === "string") { zustand = s; planen(); } else knoten.warn(`Item ${item}: ${s.error}`);
    }, 300);

    knoten.on("close", (done) => {
      clearTimeout(timer);
      verbindung.removeListener("ereignis", aufEreignis);
      statusAus();
      verbindung.abmelden();
      done();
    });
  }
  RED.nodes.registerType("openhab5-time", OpenHAB5TimeNode);
};
module.exports.naechsterZeitpunkt = naechsterZeitpunkt;
