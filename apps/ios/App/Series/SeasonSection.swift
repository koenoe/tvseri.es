import Core
import SwiftUI

/// The season block and its wall (Show boards, "The wall"; the web's
/// `SeasonHeader`): the season menu and its facts, the season line 4 under
/// them, then the wall 12 under the line.
struct SeasonSection: View {
    let page: SeriesPage
    let series: Series
    let episodes: Namespace.ID
    @Binding var seasonPopoverOpen: Bool
    let onEpisode: (Episode.Ref) -> Void
    var onMarkEpisode: MarkEpisode? = nil
    var onPaintSeasonRun: (([EpisodeTile], Bool) -> Void)? = nil
    var onOpenSeasonPanel: (() -> Void)? = nil

    @Environment(AppModel.self) private var model

    var body: some View {
        let locked = model.phase == .signedIn && page.meFailed && page.me == nil
        if let selected = page.selectedSeason, !series.seasons.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    SeasonHeader(
                        page: page,
                        series: series,
                        selected: selected,
                        seasonPopoverOpen: $seasonPopoverOpen,
                        onOpenSeasonPanel: onOpenSeasonPanel
                    )
                    if let season = page.season {
                        if !season.line.isEmpty {
                            SeasonLine(
                                line: season.line,
                                episodes: season.allEpisodes,
                                locked: locked,
                                onToggle: onMarkEpisode,
                                onPaintRun: onPaintSeasonRun,
                                onOpen: onEpisode
                            )
                        }
                    } else if !page.failedSeasons.contains(selected) {
                        SeasonLineGhost()
                    }
                }
                if let season = page.season {
                    let tiles = season.allEpisodes
                    let missingStills = tiles.filter(\.still.isEmpty).count
                    let standIn = missingStills <= 1 ? series.art.backdrop : ""
                    EpisodeWall(
                        season: season,
                        standIn: standIn,
                        episodes: episodes,
                        locked: locked,
                        onEpisode: onEpisode,
                        onMarkEpisode: onMarkEpisode
                    )
                    // A new season is a new wall: its fold starts closed.
                    .id(season.number)
                } else if page.failedSeasons.contains(selected) {
                    ZStack {
                        WallSkeleton(look: .failed)
                        RetryLine(message: .seasonUnavailable, look: .row) {
                            await page.select(season: selected)
                        }
                        .padding(.horizontal, Spacing.s16)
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
struct SeasonHeader: View {
    let page: SeriesPage
    let series: Series
    let selected: Int
    @Binding var seasonPopoverOpen: Bool
    var onOpenSeasonPanel: (() -> Void)? = nil

    @Environment(\.pose) private var pose

    /// Stacked closed, one row from tall; `SeasonGhost` keeps the same.
    static func layout(_ pose: Pose) -> AnyLayout {
        pose == .closed
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s4))
            : AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.metaGap))
    }

    var body: some View {
        let layout = SeasonHeader.layout(pose)
        layout {
            SeasonTrigger(
                page: page,
                series: series,
                selected: selected,
                popoverPresented: $seasonPopoverOpen,
                onOpenSeasonPanel: onOpenSeasonPanel
            )
            if let facts = page.season?.facts {
                FlowLayout(spacing: Spacing.metaGap, lineSpacing: Spacing.s4) {
                    SeasonFacts(facts: facts)
                }
            } else if !page.failedSeasons.contains(selected) {
                SeasonFactsGhost()
            }
        }
    }
}

/// Liquid Glass season selector trigger (`Season 4 ⌃⌄`): opens an anchored
/// `.popover` directly below the trigger Open Wide, and delegates to the
/// screen's native `.sheet` (Held Tall) or `ClosedBottomCard` (Closed Duo).
private struct SeasonTrigger: View {
    let page: SeriesPage
    let series: Series
    let selected: Int
    @Binding var popoverPresented: Bool
    var onOpenSeasonPanel: (() -> Void)? = nil

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        Button {
            if kitWide {
                popoverPresented.toggle()
            } else {
                onOpenSeasonPanel?()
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
        .buttonStyle(.plain)
        .popover(isPresented: $popoverPresented, arrowEdge: .top) {
            SeasonPanelBody(
                page: page,
                series: series,
                selected: selected,
                horizontalPadding: Spacing.s16
            ) { number in
                popoverPresented = false
                guard number != selected else { return }
                Task { await page.select(season: number) }
            }
            .frame(width: 340)
            .frame(maxHeight: 460)
            .preferredColorScheme(.dark)
            .presentationCompactAdaptation(.popover)
        }
        .sensoryFeedback(.selection, trigger: selected)
        .accessibilityLabel(Text(.seriesSeasonMenu))
        .accessibilityValue(name)
    }

    private var name: String {
        series.seasons.first { $0.number == selected }?.name ?? ""
    }
}
