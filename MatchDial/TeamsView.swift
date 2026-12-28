import SwiftUI

struct TeamsView: View {
    @EnvironmentObject private var store: MatchStore
    @State private var searchText = ""

    private var filteredTeams: [TeamInfo] {
        let trimmed = searchText.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return store.allTeams }
        let q = trimmed.lowercased(with: store.language.locale)
        return store.allTeams.filter {
            $0.name.lowercased(with: store.language.locale).contains(q)
            || $0.shortName.lowercased(with: store.language.locale).contains(q)
        }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Text(L10n.tr("teams_hint", language: store.language))
                        .font(DS.Typography.body)
                        .foregroundStyle(DS.Colors.textSecondary)
                }

                Section(L10n.format("teams_selected", language: store.language, store.favoriteTeamIDs.count)) {
                    ForEach(filteredTeams) { team in
                        let selected = store.isFavorite(team.id)
                        Button {
                            store.toggleFavorite(teamID: team.id)
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(team.name)
                                        .font(DS.Typography.headline)
                                        .foregroundStyle(DS.Colors.textPrimary)
                                    Text("\(team.shortName) • \(team.country)")
                                        .font(DS.Typography.caption)
                                        .foregroundStyle(DS.Colors.textSecondary)
                                }
                                Spacer()
                                Image(systemName: selected ? "star.fill" : "star")
                                    .foregroundStyle(selected ? DS.Colors.warning : DS.Colors.textSecondary)
                                    .font(.title3)
                            }
                        }
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .background(DS.Colors.canvas)
            .navigationTitle(L10n.tr("tab_teams", language: store.language))
            .searchable(text: $searchText, prompt: L10n.tr("search_teams", language: store.language))
        }
    }
}
