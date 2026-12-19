"use strict";
const { Things } = require("nodejs-openhab-rest-client");
const { passt } = require("./lib/verbindung");
const { statusVerfolgen, kurz } = require("./lib/status");

module.exports = function (RED) {
  /** Thing-Trigger: Thing <uid> received update [status] / changed [from] [to]. */
  function OpenHAB5ThingNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const verbindung = server.verbindung;
    const muster = (config.thing || "").trim();
    // statuschanged = "changed", status = "received update"
    const art = config.eventtype === "status" ? "status" : "statuschanged";
    const liste = (t) => String(t || "").split(",").map((x) => x.trim().toUpperCase())
      .filter(Boolean);
    const nurVon = liste(config.from);
    const nurNach = liste(config.to);
    const statusAus = statusVerfolgen(knoten, verbindung);

    function senden(uid, ereignis, neu, alt, roh) {
      knoten.letzterText = kurz(`${uid.split(":").pop()}: ${neu.status}`);
      knoten.status({ fill: neu.status === "ONLINE" ? "green" : "yellow", shape: "dot",
        text: knoten.letzterText });
      knoten.send({ topic: uid, payload: neu.status, detail: neu.statusDetail,
        description: neu.description, oldValue: alt ? alt.status : undefined,
        event: ereignis, openhab: roh });
    }

    const aufEreignis = (e) => {
      if (e.bereich !== "things" || e.art !== art) return;
      if (!passt(muster, e.name)) return;
      // statuschanged liefert [neu, alt], status nur den neuen Status
      const p = e.roh.payload;
      const neu = Array.isArray(p) ? p[0] : p;
      const alt = Array.isArray(p) ? p[1] : undefined;
      if (!neu || !neu.status) return;
      if (nurNach.length && !nurNach.includes(neu.status)) return;
      if (nurVon.length && (!alt || !nurVon.includes(alt.status))) return;
      senden(e.name, art, neu, alt, e.roh);
    };
    verbindung.on("ereignis", aufEreignis);
    verbindung.anmelden();

    if (config.initial === true || config.initial === "true") {
      setTimeout(async () => {
        const liste2 = await new Things(server.client).getThings(true);
        if (!Array.isArray(liste2)) return knoten.warn(`Things: ${liste2 && liste2.error}`);
        for (const t of liste2) {
          if (passt(muster, t.UID) && t.statusInfo) senden(t.UID, "initial", t.statusInfo);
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
  RED.nodes.registerType("openhab5-thing", OpenHAB5ThingNode);
};
