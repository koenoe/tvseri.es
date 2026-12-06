import Core
import SwiftUI

/// The season header (the native season menu and its facts), the season
/// line, and the episode wall.
struct SeasonSection: View {
    let page: SeriesPage
    let series: Series
    let episodes: Namespace.ID
    let onEpisode: (Episode.Ref) -> Void

    var body: some View {
        if let selected = page.selectedSeason, !series.seasons.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    SeasonHeader(page: page, series: series, selected: selected)
                    if let season = page.season, !season.line.isEmpty {
                        SeasonLine(line: season.line)
                    }
                }
                if let season = page.season {
                    EpisodeWall(season: season, episodes: episodes, onEpisode: onEpisode)
                        // A new season is a new wall: its fold starts closed.
                        .id(season.number)
                } else if page.failedSeasons.contains(selected) {
                    RetryLine(message: .seasonUnavailable) {
                        Task { await page.select(season: selected) }
                    }
                } else {
                    WallSkeleton()
                }
            }
        }
    }
}

/// "Season 4 ⌃⌄" as a native pull-down menu, then the season's facts.
private struct SeasonHeader: View {
    let page: SeriesPage
    let series: Series
    let selected: Int

    var body: some View {
        FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
            menu
            if let facts = page.season?.facts {
                SeasonFacts(facts: facts)
            }
        }
    }

    private var menu: some View {
        Menu {
            Picker(selection: selection) {
                ForEach(series.seasons) { option in
                    // The system menu draws its rows in SF; the sub-line is
                    // the web's "2024 · 10 episodes".
                    Text(option.name).tag(option.number)
                        .badge(Text(option.sub))
                }
            } label: {
                Text(.seriesSeasonMenu)
            }
        } label: {
            HStack(spacing: Spacing.s6) {
                Text(name)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Image(systemName: "chevron.up.chevron.down")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.8))
            }
            .frame(minHeight: 44)
            .contentShape(.rect)
        }
        .accessibilityLabel(Text(.seriesSeasonMenu))
        .accessibilityValue(name)
    }

    private var name: String {
        series.seasons.first { $0.number == selected }?.name ?? ""
    }

    private var selection: Binding<Int> {
        Binding {
            selected
        } set: { number in
            Task { await page.select(season: number) }
        }
    }
}
