"use strict";
const { Verbindung } = require("./lib/verbindung");
const { Items } = require("nodejs-openhab-rest-client");

module.exports = function (RED) {
  function OpenHAB5ConfigNode(config) {
    RED.nodes.createNode(this, config);
    const knoten = this;
    knoten.name = config.name;
    knoten.url = config.url;
    knoten.verbindung = new Verbindung({
      url: config.url,
      token: knoten.credentials.token,
      benutzer: knoten.credentials.username,
      passwort: knoten.credentials.password,
      timeout: config.timeout
    });
    knoten.client = knoten.verbindung.client;
    knoten.on("close", (done) => {
      knoten.verbindung.stoppen();
      knoten.verbindung.removeAllListeners();
      done();
    });
  }

  RED.nodes.registerType("openhab5-config", OpenHAB5ConfigNode, {
    credentials: {
      token: { type: "password" },
      username: { type: "text" },
      password: { type: "password" }
    }
  });

  // Item-Liste für die Auswahl im Editor
  RED.httpAdmin.get("/openhab5/items/:id", RED.auth.needsPermission("openhab5-config.read"),
    async (req, res) => {
      const knoten = RED.nodes.getNode(req.params.id);
      if (!knoten || !knoten.client) return res.json([]);
      const items = await new Items(knoten.client).getItems({ fields: "name,type,label" });
      res.json(Array.isArray(items)
        ? items.map((i) => ({ name: i.name, type: i.type, label: i.label || "" }))
          .sort((a, b) => a.name.localeCompare(b.name))
        : []);
    });
};
