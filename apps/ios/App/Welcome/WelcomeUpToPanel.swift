import Core
import SwiftUI

/// Inline "I'm up to…" episode picker inside `WelcomeSeriesCard`: season tabs
/// + full-width equal-column episode chips in the glass panel
/// (`WelcomeGlassPanel`), every mark undated.
struct WelcomeUpToPanel: View {
    let welcome: Welcome
    let history: SeriesHistory?
    let failed: Bool
    /// Geometry known before the history arrives. An unknown season
    /// takes the scrolling grid's cap, never hundreds of ghost chips.
    struct Room {
        let tabs: Bool
        let episodes: Int?
        let note: Bool

        init(history: SeriesHistory?, series: Series?, seasons: [Int]) {
            tabs = seasons.count > 1 || (seasons.isEmpty && series == nil)
            if let history {
                let offered = history.regularSeasons.filter { seasons.contains($0.seasonNumber) }
                episodes = offered.map(\.episodes.count).max()
                note = offered.contains { $0.episodes.contains { !$0.isAired } }
            } else {
                let options = series?.seasons.filter { $0.number > 0 } ?? []
                episodes = options.allSatisfy { $0.episodeCount != nil } ? options.compactMap(\.episodeCount).max() : nil
                note = options.isEmpty || options.contains { $0.tone == .pink }
            }
        }
    }

    let room: Room
    @Binding var selectedSeason: Int
    let onRetry: () async -> Void
    let onPick: (Episode.Ref) -> Void

    @State private var direction: CGFloat?
    @Environment(\.pose) private var pose

    private var columns: Int {
        pose == .closed ? 4 : 5
    }

    private var rows: Int {
        guard let count = room.episodes else { return WelcomeGlass.visibleRows + 1 }
        return max(1, (count + columns - 1) / columns)
    }

    private var gridHeight: CGFloat { WelcomeGlass.gridHeight(rows: rows, size: .episode) }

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
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s16) {
                        if room.tabs {
                            UpToSeasonSelector.placeholder(Welcome.fill(welcome.watched.season, ["n": "1"]))
                        }
                        let cap = columns * (WelcomeGlass.visibleRows + 1)
                        let count = min(room.episodes ?? cap, cap)
                        WelcomeChipGrid(count: count, columns: columns) {
                            ForEach(0..<count, id: \.self) { _ in WelcomeChipGhost(size: .episode) }
                        }
                        .ghostPulse()
                        if room.note {
                            Text(verbatim: welcome.watching.upTo.notOut)
                                .kitFont(.caption)
                                .hidden()
                        }
                    }
                    .retryOverlay(failed) {
                        RetryLine(message: "\(welcome.watching.upTo.failed)") { await onRetry() }
                    }
                }
            }
        }
        .recordsSnapshotFrame("welcome-card-panel")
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
                onSelect: { number in
                    guard number != selectedSeason else { return }
                    direction = number > selectedSeason ? 1 : -1
                    selectedSeason = number
                }
            )
            .recordsSnapshotFrame("welcome-card-tabs")
        }

        if let active {
            seasonGrid(active, among: seasons)
                .welcomeStepArrives(direction, inCard: true)
                .replacedAtOnce(id: active.seasonNumber)
        }
    }

    private func seasonGrid(_ season: SeriesHistory.SeasonGroup, among seasons: [SeriesHistory.SeasonGroup]) -> some View {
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
            .frame(minHeight: gridHeight, alignment: .topLeading)

            if room.note {
                // Size to the longest note, including at larger text sizes.
                ZStack(alignment: .leading) {
                    ForEach(seasons) { option in
                        if let next = option.episodes.first(where: { !$0.isAired }) {
                            let line = next.airDateText.isEmpty
                                ? Welcome.fill(welcome.watching.upTo.notOut, ["n": String(next.episodeNumber)])
                                : Welcome.fill(welcome.watching.upTo.outOn, ["n": String(next.episodeNumber), "date": next.airDateText])
                            Text(verbatim: line)
                                .kitFont(.caption)
                                .foregroundStyle(Color.pinkLight)
                                .fixedSize(horizontal: false, vertical: true)
                                .opacity(option.id == season.id ? 1 : 0)
                                .accessibilityHidden(option.id != season.id)
                        }
                    }
                }
            }
        }
    }
}
