"use strict";
const { ItemTester, ThingTester, RuleTester, SitemapTester, ChannelTester } =
  require("nodejs-openhab-test-suite");

/** Prüfungen aus nodejs-openhab-test-suite: Ausgang 1 bestanden, Ausgang 2 nicht. */
const PRUEFUNGEN = {
  itemExists: (t, a) => t.item.doesItemExist(a.ziel),
  itemType: (t, a) => t.item.checkItemIsType(a.ziel, a.wert),
  itemState: (t, a) => t.item.checkItemHasState(a.ziel, a.wert),
  groupMember: (t, a) => t.item.doesGroupContainMember(a.ziel, a.wert),
  testSwitch: (t, a) => t.item.testSwitch(a.ziel, a.wert, a.erwartet || null, a.timeout),
  testDimmer: (t, a) => t.item.testDimmer(a.ziel, a.wert, a.erwartet || null, a.timeout),
  testNumber: (t, a) => t.item.testNumber(a.ziel, a.wert, a.erwartet || null, a.timeout),
  testString: (t, a) => t.item.testString(a.ziel, a.wert, a.erwartet || null, a.timeout),
  testRollershutter: (t, a) => t.item.testRollershutter(a.ziel, a.wert, a.erwartet || null,
    a.timeout),
  testContact: (t, a) => t.item.testContact(a.ziel, a.wert, a.erwartet || null, a.timeout),
  thingOnline: (t, a) => t.thing.isThingOnline(a.ziel),
  ruleActive: (t, a) => t.rule.isRuleActive(a.ziel),
  ruleExecution: (t, a) => t.rule.testRuleExecution(a.ziel, a.wert, a.erwartet, a.timeout),
  itemLinked: (t, a) => t.channel.isItemLinkedToAnyChannel(a.ziel),
  sitemapExists: (t, a) => t.sitemap.doesSitemapExist(a.ziel),
  sitemapItem: (t, a) => t.sitemap.doesSitemapContainItem(a.ziel, a.wert)
};

module.exports = function (RED) {
  function OpenHAB5TestNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    const server = RED.nodes.getNode(config.server);
    if (!server) {
      knoten.status({ fill: "red", shape: "ring", text: "keine Verbindung konfiguriert" });
      return;
    }
    const t = {
      item: new ItemTester(server.client),
      thing: new ThingTester(server.client),
      rule: new RuleTester(server.client),
      sitemap: new SitemapTester(server.client),
      channel: new ChannelTester(server.client)
    };

    knoten.on("input", async (msg, send, done) => {
      const art = msg.check || config.check;
      const pruefung = PRUEFUNGEN[art];
      if (!pruefung) return done(new Error(`Unbekannte Prüfung: ${art}`));
      const a = {
        ziel: msg.target || config.target || msg.topic,
        wert: msg.value !== undefined ? msg.value : config.value,
        erwartet: msg.expected !== undefined ? msg.expected : config.expected,
        timeout: Number(msg.timeout || config.timeout || 10)
      };
      const start = Date.now();
      let ok = false;
      try {
        ok = (await pruefung(t, a)) === true;
      } catch (fehler) {
        knoten.warn(`${art}: ${fehler.message}`);
      }
      msg.payload = ok;
      msg.test = { check: art, target: a.ziel, value: a.wert, expected: a.erwartet,
        passed: ok, ms: Date.now() - start };
      knoten.status(ok ? { fill: "green", shape: "dot", text: `${art}: bestanden` }
        : { fill: "red", shape: "dot", text: `${art}: nicht bestanden` });
      send(ok ? [msg, null] : [null, msg]);
      done();
    });
  }
  RED.nodes.registerType("openhab5-test", OpenHAB5TestNode);
  module.exports.PRUEFUNGEN = PRUEFUNGEN;
};
