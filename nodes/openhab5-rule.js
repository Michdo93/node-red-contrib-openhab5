"use strict";
const { Rules } = require("nodejs-openhab-rest-client");
const { RuleTester } = require("nodejs-openhab-test-suite");
const { kurz } = require("./lib/status");

module.exports = function (RED) {
  function OpenHAB5RuleNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const regeln = new Rules(server.client);
    const tester = new RuleTester(server.client);

    knoten.on("input", async (msg, send, done) => {
      const uid = config.rule || msg.rule || msg.topic;
      const aktion = msg.action || config.action || "run";
      if (!uid) return done(new Error("Keine Regel: UID eintragen oder msg.topic setzen"));
      let ergebnis;
      if (aktion === "run") {
        const kontext = msg.payload && typeof msg.payload === "object" ? msg.payload : {};
        ergebnis = await regeln.runNow(uid, kontext);
      } else if (aktion === "enable") ergebnis = await regeln.setRuleState(uid, true);
      else if (aktion === "disable") ergebnis = await regeln.setRuleState(uid, false);
      else if (aktion === "status") ergebnis = await tester.getRuleStatus(uid);
      else return done(new Error(`Unbekannte Aktion: ${aktion}`));
      if (ergebnis && ergebnis.error) {
        knoten.status({ fill: "red", shape: "ring", text: kurz(ergebnis.error) });
        return done(new Error(`${uid} (${aktion}): ${ergebnis.error}`));
      }
      knoten.status({ fill: "green", shape: "dot", text: kurz(`${uid}: ${aktion}`) });
      msg.topic = uid;
      msg.payload = ergebnis;
      send(msg);
      done();
    });
  }
  RED.nodes.registerType("openhab5-rule", OpenHAB5RuleNode);
};
