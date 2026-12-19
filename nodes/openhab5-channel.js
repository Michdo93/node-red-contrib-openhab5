"use strict";
const { passt } = require("./lib/verbindung");
const { statusVerfolgen, kurz } = require("./lib/status");

module.exports = function (RED) {
  /** Channel-Trigger: Channel "<uid>" triggered [event], z. B. Taster, Sonnenaufgang. */
  function OpenHAB5ChannelNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const verbindung = server.verbindung;
    const muster = (config.channel || "").trim();
    const nurEreignis = String(config.event || "").split(",").map((x) => x.trim())
      .filter(Boolean);
    const statusAus = statusVerfolgen(knoten, verbindung);

    const aufEreignis = (e) => {
      if (e.bereich !== "channels" || e.art !== "triggered") return;
      const p = e.roh.payload || {};
      // Topic: openhab/channels/<channelUID>/triggered – die UID enthält Doppelpunkte
      const uid = p.channel || String(e.roh.topic).split("/").slice(2, -1).join("/");
      if (!passt(muster, uid)) return;
      if (nurEreignis.length && !nurEreignis.includes(p.event)) return;
      knoten.letzterText = kurz(`${uid.split(":").pop()}: ${p.event}`);
      knoten.status({ fill: "green", shape: "dot", text: knoten.letzterText });
      knoten.send({ topic: uid, payload: p.event, event: "triggered", openhab: e.roh });
    };
    verbindung.on("ereignis", aufEreignis);
    verbindung.anmelden();

    knoten.on("close", (done) => {
      verbindung.removeListener("ereignis", aufEreignis);
      statusAus();
      verbindung.abmelden();
      done();
    });
  }
  RED.nodes.registerType("openhab5-channel", OpenHAB5ChannelNode);
};
