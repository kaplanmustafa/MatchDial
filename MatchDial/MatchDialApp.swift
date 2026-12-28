import SwiftUI

@main
struct MatchDialApp: App {
    @StateObject private var store = MatchStore()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(store)
                .preferredColorScheme(store.themeMode.colorScheme)
                .environment(\.layoutDirection, store.language.isRTL ? .rightToLeft : .leftToRight)
                .environment(\.locale, store.language.locale)
                .task {
                    await store.refresh()
                }
        }
    }
}
