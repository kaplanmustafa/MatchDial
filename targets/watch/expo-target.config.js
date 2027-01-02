/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: "watch",
  name: "MatchDialWatch",
  displayName: "MatchDial",
  bundleIdentifier: ".watchkitapp",
  deploymentTarget: "10.0",
  icon: "../../assets/icon.png",
  colors: {
    $accent: "#0D8556",
  },
  frameworks: ["SwiftUI", "UserNotifications"],
  entitlements: {
    "com.apple.security.application-groups": ["group.com.kaplanmustafa.matchdial"],
  },
};
