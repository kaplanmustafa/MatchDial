/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: "widget",
  name: "MatchDialWidget",
  bundleIdentifier: ".widget",
  deploymentTarget: "17.0",
  frameworks: ["SwiftUI", "WidgetKit", "AppIntents", "ActivityKit"],
  entitlements: {
    "com.apple.security.application-groups": ["group.com.kaplanmustafa.matchdial"],
  },
};
