import Core
import SwiftUI

/// The season block and its wall (Show boards, "The wall"; the web's
/// `SeasonHeader`): the season menu and its facts, the season line 4 under
/// them, then the wall 12 under the line.
struct SeasonSection: View {
    let page: SeriesPage
    let series: Series
    let episodes: Namespace.ID
    let onEpisode: (Episode.Ref) -> Void
    var onMarkEpisode: ((EpisodeTile) -> Void)? = nil

    var body: some View {
        if let selected = page.selectedSeason, !series.seasons.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    SeasonHeader(page: page, series: series, selected: selected)
                    if let season = page.season, !season.line.isEmpty {
                        SeasonLine(line: season.line)
                    }
                }
                if let season = page.season {
                    EpisodeWall(
                        season: season,
                        standIn: series.art.backdrop,
                        episodes: episodes,
                        onEpisode: onEpisode,
                        onMarkEpisode: onMarkEpisode
                    )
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

/// "Season 4 ⌃⌄" and the season's facts: stacked closed (4 apart), side by
/// side held tall and open wide (16 apart), the facts wrapping 4 apart, as
/// the boards draw them.
private struct SeasonHeader: View {
    let page: SeriesPage
    let series: Series
    let selected: Int

    @Environment(\.pose) private var pose

    var body: some View {
        let layout = pose == .closed
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s4))
            : AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.metaGap))
        layout {
            SeasonMenu(page: page, series: series, selected: selected)
            if let facts = page.season?.facts {
                FlowLayout(spacing: Spacing.metaGap, lineSpacing: Spacing.s4) {
                    SeasonFacts(facts: facts)
                }
            }
        }
    }
}

/// The native season menu (Overlays · Menus): a row per season, Specials
/// last, the current one checked; each row's subtitle is its episode count
/// ("10 episodes"). A row is a `Toggle`, which a menu draws with the
/// checkmark and a second `Text` as the subtitle; `.badge` isn't drawn in
/// menus, which is why the counts were missing.
private struct SeasonMenu: View {
    let page: SeriesPage
    let series: Series
    let selected: Int

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        Menu {
            ForEach(series.seasons) { option in
                Toggle(isOn: binding(option.number)) {
                    Text(option.name)
                    Text(subtitle(for: option))
                }
            }
        } label: {
            // The web's trigger in the board's k-menu: title3, chevron 6 apart at white/60.
            HStack(spacing: Spacing.iconGap) {
                Text(name)
                    .kitFont(kitWide ? .title2 : .title3)
                    .foregroundStyle(.white)
                GlyphIcon(systemName: "chevron.up.chevron.down", size: 14, textStyle: .headline, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.6))
            }
            .frame(minHeight: 44)
            .contentShape(.rect)
        }
        .menuOrder(.fixed)
        .accessibilityLabel(Text(.seriesSeasonMenu))
        .accessibilityValue(name)
    }

    private var name: String {
        series.seasons.first { $0.number == selected }?.name ?? ""
    }

    private func subtitle(for option: Series.SeasonOption) -> String {
        if let memberState = page.me?.seasons.first(where: { $0.number == option.number }),
           !memberState.state.isEmpty {
            return memberState.state
        }
        return option.menuSubtitle
    }

    private func binding(_ number: Int) -> Binding<Bool> {
        Binding {
            number == selected
        } set: { on in
            guard on, number != selected else { return }
            Task { await page.select(season: number) }
        }
    }
}
