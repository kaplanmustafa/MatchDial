import SwiftUI

struct MatchesView: View {
    @EnvironmentObject private var store: MatchStore
    @State private var selectedFilter: MatchFilter = .all
    @State private var searchText = ""
    @State private var selectedMatch: MatchItem?

    private let filters: [MatchFilter] = [
        .all,
        .favorites,
        .league(.superLig),
        .league(.championsLeague),
        .league(.europaLeague),
        .league(.conferenceLeague)
    ]

    private var filteredMatches: [MatchItem] {
        store.filteredMatches(filter: selectedFilter, searchText: searchText)
    }

    private var groupedMatches: [(String, [MatchItem])] {
        var order: [String] = []
        var dict: [String: [MatchItem]] = [:]
        for match in filteredMatches {
            let key = match.kickoffDayHeader(language: store.language)
            if dict[key] == nil {
                order.append(key)
                dict[key] = []
            }
            dict[key]?.append(match)
        }
        return order.map { ($0, dict[$0] ?? []) }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: DS.Spacing.md) {
                    if let error = store.lastError {
                        DSCard(padding: DS.Spacing.sm) {
                            HStack(spacing: DS.Spacing.xs) {
                                Image(systemName: "wifi.exclamationmark")
                                    .foregroundStyle(DS.Colors.warning)
                                Text(error)
                                    .font(DS.Typography.caption)
                                    .foregroundStyle(DS.Colors.textSecondary)
                                Spacer()
                            }
                        }
                        .padding(.horizontal, DS.Spacing.md)
                    }

                    if let hero = store.heroMatch, searchText.isEmpty, selectedFilter == .all || selectedFilter == .favorites {
                        HeroMatchCard(match: hero, language: store.language)
                            .padding(.horizontal, DS.Spacing.md)
                            .onTapGesture {
                                selectedMatch = hero
                            }
                    }

                    filterStrip

                    if filteredMatches.isEmpty {
                        ContentUnavailableView(
                            L10n.tr("empty_matches_title", language: store.language),
                            systemImage: "sportscourt",
                            description: Text(L10n.tr("empty_matches_desc", language: store.language))
                        )
                        .padding(.top, DS.Spacing.xl)
                    } else {
                        LazyVStack(alignment: .leading, spacing: DS.Spacing.lg) {
                            ForEach(groupedMatches, id: \.0) { sectionTitle, items in
                                VStack(alignment: .leading, spacing: DS.Spacing.sm) {
                                    Text(sectionTitle)
                                        .font(DS.Typography.headline)
                                        .foregroundStyle(DS.Colors.textSecondary)
                                        .padding(.horizontal, DS.Spacing.md)

                                    ForEach(items) { match in
                                        MatchRowCard(
                                            match: match,
                                            language: store.language,
                                            isFavorite: match.involves(favoriteIDs: store.favoriteTeamIDs)
                                        )
                                        .padding(.horizontal, DS.Spacing.md)
                                        .onTapGesture {
                                            selectedMatch = match
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                .padding(.vertical, DS.Spacing.sm)
            }
            .background(DS.Colors.canvas)
            .navigationTitle("MatchDial")
            .searchable(text: $searchText, prompt: L10n.tr("search_matches", language: store.language))
            .refreshable {
                await store.refresh()
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    if store.isRefreshing {
                        ProgressView()
                    } else {
                        Button {
                            Task { await store.refresh() }
                        } label: {
                            Image(systemName: "arrow.clockwise")
                        }
                        .accessibilityLabel(L10n.tr("refresh_label", language: store.language))
                    }
                }
            }
            .sheet(item: $selectedMatch) { match in
                MatchDetailSheet(match: match, language: store.language)
                    .presentationDetents([.medium])
            }
        }
    }

    private var filterStrip: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: DS.Spacing.xs) {
                ForEach(filters) { filter in
                    DSFilterChip(
                        title: filter.title(language: store.language),
                        isActive: filter == selectedFilter
                    ) {
                        withAnimation(.easeInOut(duration: 0.18)) {
                            selectedFilter = filter
                        }
                    }
                }
            }
            .padding(.horizontal, DS.Spacing.md)
        }
    }
}

private struct HeroMatchCard: View {
    let match: MatchItem
    let language: AppLanguage

    var body: some View {
        VStack(alignment: .leading, spacing: DS.Spacing.sm + 2) {
            HStack {
                Label(match.league.localizedName(language: language), systemImage: match.league.symbolName)
                    .font(DS.Typography.caption)
                    .foregroundStyle(.white.opacity(0.92))
                Spacer()
                Text(match.countdownText(language: language))
                    .font(DS.Typography.micro)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(.white.opacity(0.22), in: Capsule())
                    .foregroundStyle(.white)
            }

            HStack(spacing: DS.Spacing.sm) {
                VStack(alignment: .leading, spacing: DS.Spacing.xxs) {
                    Text(match.homeTeam.shortName)
                        .font(DS.Typography.display)
                        .foregroundStyle(.white)
                    Text(match.homeTeam.name)
                        .font(DS.Typography.caption)
                        .foregroundStyle(.white.opacity(0.88))
                        .lineLimit(1)
                }
                Spacer()
                Text("VS")
                    .font(DS.Typography.micro)
                    .foregroundStyle(.white.opacity(0.72))
                Spacer()
                VStack(alignment: .trailing, spacing: DS.Spacing.xxs) {
                    Text(match.awayTeam.shortName)
                        .font(DS.Typography.display)
                        .foregroundStyle(.white)
                    Text(match.awayTeam.name)
                        .font(DS.Typography.caption)
                        .foregroundStyle(.white.opacity(0.88))
                        .lineLimit(1)
                }
            }

            Divider()
                .overlay(.white.opacity(0.24))

            HStack {
                Label(match.kickoffText(language: language), systemImage: "calendar.badge.clock")
                    .font(DS.Typography.caption)
                    .foregroundStyle(.white.opacity(0.95))
                Spacer()
                DSChannelPill(channel: match.channel, isFree: match.isFreeToAir ?? false, onDarkHero: true)
            }
        }
        .padding(DS.Spacing.lg)
        .background(
            LinearGradient(
                colors: [match.league.accentColor, match.league.accentColor.opacity(0.74)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: DS.Radius.xl, style: .continuous)
        )
        .shadow(color: match.league.accentColor.opacity(0.25), radius: 12, y: 5)
    }
}

private struct MatchRowCard: View {
    let match: MatchItem
    let language: AppLanguage
    let isFavorite: Bool

    var body: some View {
        DSCard(padding: DS.Spacing.sm + 2) {
            VStack(alignment: .leading, spacing: DS.Spacing.xs + 2) {
                HStack(spacing: 6) {
                    Circle()
                        .fill(match.league.accentColor)
                        .frame(width: 8, height: 8)
                    Text(match.league.localizedName(language: language))
                        .font(DS.Typography.caption)
                        .foregroundStyle(DS.Colors.textSecondary)
                    if let matchday = match.matchday {
                        Text("• \(matchday)")
                            .font(DS.Typography.caption)
                            .foregroundStyle(DS.Colors.textSecondary.opacity(0.75))
                    }
                    Spacer()
                    if isFavorite {
                        Image(systemName: "star.fill")
                            .font(.caption)
                            .foregroundStyle(DS.Colors.warning)
                    }
                    Text(match.kickoffTimeOnly(language: language))
                        .font(DS.Typography.callout.monospacedDigit())
                        .foregroundStyle(DS.Colors.textPrimary)
                }

                HStack(spacing: DS.Spacing.xs) {
                    Text(match.title)
                        .font(DS.Typography.headline)
                        .foregroundStyle(DS.Colors.textPrimary)
                        .lineLimit(1)
                    Spacer()
                    DSChannelPill(channel: match.channel, isFree: match.isFreeToAir ?? false, onDarkHero: false)
                }

                if let stadium = match.stadium {
                    HStack(spacing: 4) {
                        Image(systemName: "mappin.and.ellipse")
                            .font(.caption2)
                        Text(stadium)
                            .font(DS.Typography.caption)
                    }
                    .foregroundStyle(DS.Colors.textSecondary)
                }
            }
        }
    }
}

private struct MatchDetailSheet: View {
    let match: MatchItem
    let language: AppLanguage
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section(L10n.tr("section_match", language: language)) {
                    LabeledContent(L10n.tr("label_league", language: language), value: match.league.localizedName(language: language))
                    if let matchday = match.matchday {
                        LabeledContent(L10n.tr("label_matchday", language: language), value: matchday)
                    }
                    LabeledContent(L10n.tr("label_home", language: language), value: match.homeTeam.name)
                    LabeledContent(L10n.tr("label_away", language: language), value: match.awayTeam.name)
                }

                Section(L10n.tr("section_broadcast", language: language)) {
                    LabeledContent(L10n.tr("label_datetime", language: language), value: match.kickoffText(language: language))
                    LabeledContent(L10n.tr("label_countdown", language: language), value: match.countdownText(language: language))
                    LabeledContent(L10n.tr("label_channel", language: language), value: match.channel)
                    if let isFree = match.isFreeToAir {
                        LabeledContent(
                            L10n.tr("label_broadcast_type", language: language),
                            value: L10n.tr(isFree ? "free_to_air" : "subscription", language: language)
                        )
                    }
                    if let stadium = match.stadium {
                        LabeledContent(L10n.tr("label_stadium", language: language), value: stadium)
                    }
                }
            }
            .navigationTitle(L10n.tr("match_detail", language: language))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button(L10n.tr("close", language: language)) { dismiss() }
                }
            }
        }
    }
}
