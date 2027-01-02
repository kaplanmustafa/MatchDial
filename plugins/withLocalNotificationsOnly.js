// MatchDial schedules local notifications only. expo-notifications also adds the
// remote-push entitlement by default, which our existing App Store profile lacks.
const { withEntitlementsPlist } = require("expo/config-plugins");

module.exports = function withLocalNotificationsOnly(config) {
  return withEntitlementsPlist(config, (mod) => {
    delete mod.modResults["aps-environment"];
    return mod;
  });
};
