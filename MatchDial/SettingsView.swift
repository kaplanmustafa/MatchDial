import SwiftUI
import WidgetKit

struct SettingsView: View {
    @EnvironmentObject private var store: MatchStore
    @State private var widgetReloaded = false

    var body: some View {
        NavigationStack {
            Form {
                Section(L10n.tr("section_appearance", language: store.language)) {
                    Picker(L10n.tr("label_theme", language: store.language), selection: $store.themeMode) {
                        ForEach(ThemeMode.allCases) { mode in
                            Text(mode.title(language: store.language)).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)

                    Picker(L10n.tr("label_language", language: store.language), selection: $store.language) {
                        ForEach(AppLanguage.allCases) { lang in
                            Text(lang.displayName).tag(lang)
                        }
                    }
                }

                Section(L10n.tr("section_data", language: store.language)) {
                    LabeledContent(L10n.tr("label_season", language: store.language), value: store.payload.season)
                    LabeledContent(L10n.tr("label_total_matches", language: store.language), value: "\(store.payload.matches.count)")
                    if let sync = store.lastSyncDate {
                        LabeledContent(
                            L10n.tr("label_last_sync", language: store.language),
                            value: DateFormatting.lastSync(language: store.language).string(from: sync)
                        )
                    } else {
                        LabeledContent(
                            L10n.tr("label_last_sync", language: store.language),
                            value: L10n.tr("never_synced", language: store.language)
                        )
                    }
                    Button {
                        Task { await store.refresh() }
                    } label: {
                        HStack {
                            Text(L10n.tr("refresh_now", language: store.language))
                            Spacer()
                            if store.isRefreshing { ProgressView() }
                        }
                    }
                    Button(L10n.tr("reload_widgets", language: store.language)) {
                        WidgetCenter.shared.reloadAllTimelines()
                        widgetReloaded = true
                    }
                    if widgetReloaded {
                        Text(L10n.tr("widgets_reloaded", language: store.language))
                            .font(DS.Typography.caption)
                            .foregroundStyle(DS.Colors.brand)
                    }
                }

                Section(L10n.tr("section_widget_guide", language: store.language)) {
                    Text(L10n.tr("widget_step_1", language: store.language))
                    Text(L10n.tr("widget_step_2", language: store.language))
                    Text(L10n.tr("widget_step_3", language: store.language))
                    Text(L10n.tr("widget_step_4", language: store.language))
                }
                .font(DS.Typography.body)

                Section(L10n.tr("section_about", language: store.language)) {
                    LabeledContent(L10n.tr("label_app", language: store.language), value: "MatchDial")
                    LabeledContent(L10n.tr("label_timezone", language: store.language), value: "Europe/Istanbul (GMT+3)")
                }
            }
            .scrollContentBackground(.hidden)
            .background(DS.Colors.canvas)
            .navigationTitle(L10n.tr("tab_settings", language: store.language))
        }
    }
}
