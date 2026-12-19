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
    // Filter wie in openHAB-Regeln: received command ON, changed from OFF to ON
    const liste = (t) => String(t || "").split(",").map((x) => x.trim()).filter(Boolean);
    const nurWert = liste(config.value);
    const nurVon = liste(config.from);
    const nurNach = liste(config.to);
    const gleich = (filter, wert) => !filter.length ||
      (wert !== undefined && wert !== null && filter.includes(String(wert)));
    // Member of <gruppe>: Mitglieder der Gruppe statt Item-Muster
    const gruppe = (config.memberof || "").trim();
    let mitglieder = null;
    async function mitgliederLaden() {
      const g = await new Items(server.client).getItem(gruppe, { recursive: true });
      if (g && Array.isArray(g.members)) {
        mitglieder = new Set(g.members.map((m) => m.name));
      } else {
        mitglieder = new Set();
        knoten.warn(`Gruppe ${gruppe}: ${(g && g.error) || "keine Gruppe"}`);
      }
    }
    if (gruppe) mitgliederLaden();

    const statusAus = statusVerfolgen(knoten, verbindung);

    function senden(name, art, wert, werttyp, alterWert, roh) {
      knoten.letzterText = kurz(`${name}: ${wert}`);
      knoten.status({ fill: "green", shape: "dot", text: knoten.letzterText });
      const msg = { topic: name, payload: alsWert(wert, werttyp, umwandeln), event: art };
      if (alterWert !== undefined) msg.oldValue = oldValueOrUndefined(alterWert, werttyp);
      if (gruppe) msg.group = gruppe;
      msg.openhab = roh;
      knoten.send(msg);
    }

    function oldValueOrUndefined(alterWert, werttyp) {
      return alterWert === undefined ? undefined : alsWert(alterWert, werttyp, umwandeln);
    }

    const aufEreignis = (e) => {
      if (e.bereich !== "items") return;
      // Mitgliederliste aktuell halten, wenn Items hinzukommen oder sich ändern
      if (gruppe && ["added", "removed", "updated"].includes(e.art)) {
        mitgliederLaden();
        return;
      }
      if (e.gruppe && !ausGruppen) return;
      if (arten && e.art !== arten) return;
      if (gruppe) {
        if (!mitglieder || !mitglieder.has(e.name)) return;
      } else if (!passt(muster, e.name)) return;
      if (!gleich(nurWert, e.wert)) return;
      if (!gleich(nurVon, e.alterWert)) return;
      if (!gleich(nurNach, e.wert)) return;
      senden(e.name, e.art, e.wert, e.werttyp, e.alterWert, e.roh);
    };
    verbindung.on("ereignis", aufEreignis);
    verbindung.anmelden();

    // Auf Wunsch beim Start den aktuellen Zustand ausgeben
    if (config.initial === true || config.initial === "true") {
      setTimeout(async () => {
        const items = new Items(server.client);
        if (gruppe) {
          if (!mitglieder) await mitgliederLaden();
          const liste2 = await items.getItems({ fields: "name,state" });
          if (Array.isArray(liste2)) {
            for (const i of liste2) if (mitglieder.has(i.name)) senden(i.name, "initial", i.state, null);
          }
        } else if (muster && !muster.includes("*") && !muster.includes(",")) {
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
