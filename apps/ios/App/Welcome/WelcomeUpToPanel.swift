import Core
import SwiftUI

/// Inline "I'm up to…" episode picker inside `WelcomeSeriesCard`: season tabs
/// + full-width equal-column episode chips in the glass panel
/// (`WelcomeGlassPanel`), every mark undated ("You can add dates later").
struct WelcomeUpToPanel: View {
    let welcome: Welcome
    let history: SeriesHistory?
    let failed: Bool
    /// The chips to ghost while the history loads: the season's own size.
    let ghostChips: Int
    @Binding var selectedSeason: Int
    let onRetry: () async -> Void
    let onPick: (Episode.Ref) -> Void

    @Environment(\.pose) private var pose

    private var columns: Int {
        pose == .closed ? 4 : 5
    }

    var body: some View {
        WelcomeGlassPanel {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    Text(verbatim: welcome.watching.upTo.title)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                    Text(verbatim: welcome.watching.upTo.body)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.65))
                        .fixedSize(horizontal: false, vertical: true)
                }

                if let history {
                    loaded(history)
                } else if failed {
                    RetryLine(message: "\(welcome.watching.upTo.failed)") {
                        await onRetry()
                    }
                } else {
                    // The chips still to come, at the grid's own size.
                    WelcomeChipGrid(count: ghostChips, columns: columns) {
                        ForEach(0..<ghostChips, id: \.self) { _ in
                            WelcomeChipGhost(size: .episode)
                        }
                    }
                    .ghostPulse()
                    .accessibilityHidden(true)
                }

                Text(verbatim: welcome.watching.datesLater)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, Spacing.s4)
            }
        }
    }

    @ViewBuilder
    private func loaded(_ history: SeriesHistory) -> some View {
        let seasons = history.regularSeasons.filter { season in
            season.episodes.contains(where: \.isAired)
        }
        let active = seasons.first { $0.seasonNumber == selectedSeason } ?? seasons.first

        if seasons.count > 1 {
            UpToSeasonSelector(
                seasons: seasons,
                activeNumber: active?.seasonNumber ?? 1,
                followsActive: true,
                label: { Welcome.fill(welcome.watched.season, ["n": String($0)]) },
                onSelect: { selectedSeason = $0 }
            )
        }

        if let active {
            // One season's grid at a time: in a crossfade the old grid
            // stayed in the layout as it faded, the panel two grids tall.
            PageSwapStage(page: active.seasonNumber) { number in
                if let season = seasons.first(where: { $0.seasonNumber == number }) {
                    seasonGrid(season)
                }
            }
        }
    }

    private func seasonGrid(_ season: SeriesHistory.SeasonGroup) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            WelcomeChipGrid(count: season.episodes.count, columns: columns) {
                ForEach(season.episodes) { episode in
                    let ref = Episode.Ref(seasonNumber: season.seasonNumber, episodeNumber: episode.episodeNumber)
                    let look: WelcomeChip.Look = !episode.isAired ? .unaired : episode.isWatched ? .watched : .open
                    Button {
                        onPick(ref)
                    } label: {
                        WelcomeChip(label: MarkChip.episodeLabel(episode.episodeNumber), look: look, size: .episode)
                    }
                    .buttonStyle(.plain)
                    .disabled(!episode.isAired)
                    .accessibilityLabel(Text(verbatim: "\(Welcome.fill(welcome.states.upTo, ["code": episode.code])) \(episode.title)"))
                }
            }

            if let firstUnaired = season.episodes.first(where: { !$0.isAired }) {
                let n = String(firstUnaired.episodeNumber)
                let line = firstUnaired.airDateText.isEmpty
                    ? Welcome.fill(welcome.watching.upTo.notOut, ["n": n])
                    : Welcome.fill(welcome.watching.upTo.outOn, ["n": n, "date": firstUnaired.airDateText])
                Text(verbatim: line)
                    .kitFont(.caption)
                    .foregroundStyle(Color.pinkLight)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}
