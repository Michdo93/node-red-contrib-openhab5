"use strict";
/**
 * Eine Verbindung je Konfigurationsknoten: REST-Client plus ein gemeinsamer
 * Ereignisstrom (Server-Sent Events) für alle Knoten, die ihn nutzen.
 * Bricht der Strom ab, verbindet sie sich mit wachsender Pause neu.
 */
const { EventEmitter } = require("events");
const { OpenHABClient, Events, iterSSEEvents } = require("nodejs-openhab-rest-client");

const THEMEN = "openhab/items/*,openhab/things/*,openhab/rules/*,openhab/channels/*";

/** Zerlegt ein openHAB-Ereignis in die Felder, die Flows brauchen. */
function zerlegen(ereignis) {
  const teile = String(ereignis.topic || "").split("/");
  // openhab/items/<item>/<art>  oder  openhab/items/<gruppe>/<mitglied>/<art>
  const bereich = teile[1] || "";
  const art = teile[teile.length - 1] || "";
  let name = teile[2] || "";
  let gruppe = null;
  if (teile.length === 5) {
    gruppe = teile[2];
    name = teile[3];
  }
  const p = ereignis.payload && typeof ereignis.payload === "object" ? ereignis.payload : {};
  return {
    bereich, // items, things, rules
    name,
    gruppe,
    art, // command, state, statechanged, stateupdated, statuschanged, ...
    typ: ereignis.type,
    wert: p.value !== undefined ? p.value : p.status !== undefined ? p.status : p,
    alterWert: p.oldValue,
    werttyp: p.type,
    roh: ereignis
  };
}

/** Einfache Platzhalter: * passt auf beliebig viele Zeichen. */
function passt(muster, name) {
  if (!muster || muster === "*") return true;
  return muster.split(",").map((m) => m.trim()).filter(Boolean).some((m) => {
    const re = new RegExp("^" + m.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
    return re.test(name);
  });
}

class Verbindung extends EventEmitter {
  constructor({ url, token, benutzer, passwort, timeout }) {
    super();
    this.setMaxListeners(0);
    this.url = String(url || "").replace(/\/+$/, "");
    this.client = new OpenHABClient(this.url, benutzer || null, passwort || null,
      token || null, Number(timeout) || 10);
    this.client.ready.catch(() => {}); // Verbindungsfehler meldet der Strom
    this.nutzer = 0;
    this.aktiv = false;
    this.verbunden = false;
    this.strom = null;
  }

  anmelden() {
    this.nutzer += 1;
    if (!this.aktiv) {
      this.aktiv = true;
      this._schleife();
    }
  }

  abmelden() {
    this.nutzer = Math.max(0, this.nutzer - 1);
    if (this.nutzer === 0) this.stoppen();
  }

  stoppen() {
    this.aktiv = false;
    if (this.strom && typeof this.strom.abort === "function") this.strom.abort();
    this.strom = null;
    this._status(false, "gestoppt");
  }

  _status(verbunden, text) {
    this.verbunden = verbunden;
    this.emit("status", { verbunden, text });
  }

  async _schleife() {
    let pause = 1000;
    while (this.aktiv) {
      const strom = await new Events(this.client).getEvents(THEMEN);
      if (!this.aktiv) {
        if (strom && strom.abort) strom.abort();
        break;
      }
      if (strom && strom.error) {
        this._status(false, strom.error);
      } else {
        this.strom = strom;
        this._status(true, "verbunden");
        pause = 1000;
        try {
          for await (const ereignis of iterSSEEvents(strom)) {
            this.emit("ereignis", zerlegen(ereignis));
          }
        } catch (fehler) {
          if (this.aktiv) this._status(false, fehler.message || String(fehler));
        }
      }
      if (!this.aktiv) break;
      this._status(false, "Neuverbindung in " + Math.round(pause / 1000) + " s");
      await new Promise((r) => setTimeout(r, pause));
      pause = Math.min(pause * 2, 30000);
    }
  }
}

module.exports = { Verbindung, zerlegen, passt, THEMEN };
