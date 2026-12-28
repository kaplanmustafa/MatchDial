import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var store: MatchStore

    var body: some View {
        TabView {
            MatchesView()
                .tabItem {
                    Label(L10n.tr("tab_matches", language: store.language), systemImage: "sportscourt.fill")
                }

            TeamsView()
                .tabItem {
                    Label(L10n.tr("tab_teams", language: store.language), systemImage: "star.fill")
                }

            SettingsView()
                .tabItem {
                    Label(L10n.tr("tab_settings", language: store.language), systemImage: "gearshape.fill")
                }
        }
        .tint(DS.Colors.brand)
    }
}
