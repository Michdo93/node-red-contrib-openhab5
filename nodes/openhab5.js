"use strict";
/** Registriert alle Knoten des Pakets in Node-RED. */
module.exports = function (RED) {
  require("./openhab5-config")(RED);
  require("./openhab5-in")(RED);
  require("./openhab5-out")(RED);
  require("./openhab5-get")(RED);
  require("./openhab5-thing")(RED);
  require("./openhab5-channel")(RED);
  require("./openhab5-time")(RED);
  require("./openhab5-system")(RED);
  require("./openhab5-events")(RED);
  require("./openhab5-rule")(RED);
  require("./openhab5-test")(RED);
};
