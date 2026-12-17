"use strict";
/** Umwandlung zwischen Node-RED-Werten und openHAB-Zuständen. */

/** Macht aus msg.payload einen Befehl, den openHAB versteht. */
function alsBefehl(wert) {
  if (wert === true) return "ON";
  if (wert === false) return "OFF";
  if (wert === null || wert === undefined) return null;
  if (typeof wert === "object") {
    // HSB-Farbe als { h, s, b } oder { hue, saturation, brightness }
    const h = wert.h !== undefined ? wert.h : wert.hue;
    const s = wert.s !== undefined ? wert.s : wert.saturation;
    const b = wert.b !== undefined ? wert.b : wert.brightness;
    if (h !== undefined && s !== undefined && b !== undefined) return `${h},${s},${b}`;
    return JSON.stringify(wert);
  }
  return String(wert);
}

/** Wandelt einen Zustand auf Wunsch in einen passenden JavaScript-Wert. */
function alsWert(zustand, werttyp, umwandeln) {
  if (!umwandeln || typeof zustand !== "string") return zustand;
  if (zustand === "NULL" || zustand === "UNDEF") return null;
  if (zustand === "ON" || zustand === "OPEN") return true;
  if (zustand === "OFF" || zustand === "CLOSED") return false;
  const typ = String(werttyp || "");
  if (/^(Decimal|Percent|Quantity)/.test(typ) || /^-?\d+(\.\d+)?( .+)?$/.test(zustand)) {
    const zahl = parseFloat(zustand);
    if (!Number.isNaN(zahl)) return zahl;
  }
  return zustand;
}

module.exports = { alsBefehl, alsWert };
