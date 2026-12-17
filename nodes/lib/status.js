"use strict";
/** Gemeinsame Statusanzeige: Verbindung des Konfigurationsknotens unter dem Knoten. */
function statusVerfolgen(knoten, verbindung) {
  const zeigen = ({ verbunden, text }) => knoten.status(verbunden
    ? { fill: "green", shape: "dot", text: knoten.letzterText || "verbunden" }
    : { fill: "red", shape: "ring", text: text || "getrennt" });
  verbindung.on("status", zeigen);
  zeigen({ verbunden: verbindung.verbunden, text: verbindung.verbunden ? "verbunden" : "verbinde …" });
  return () => verbindung.removeListener("status", zeigen);
}

function kurz(text, laenge = 30) {
  text = String(text);
  return text.length > laenge ? text.slice(0, laenge - 1) + "…" : text;
}

module.exports = { statusVerfolgen, kurz };
