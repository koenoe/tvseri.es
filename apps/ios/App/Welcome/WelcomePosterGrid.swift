import Core
import SwiftUI

/// A step's posters, the suggestions or a search's results. A whole set of
/// suggestions shorter than the row centres under the head, each tile still
/// one column wide; one with a page to come keeps the full row, which that
/// page fills, so its tiles never jump left when it lands. Results start at
/// the left, under their count (owner, 29 Dec).
struct WelcomePosterGrid: View {
    let tiles: [WelcomeTile]
    let centresShortRow: Bool
    let part: SetupPart
    let welcome: Welcome
    let session: WelcomeSession
    let onTap: (WelcomeTile) -> Void
    let onSeasons: (WelcomeTile) -> Void

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let columns = WelcomeLayout.columnCount(for: pose, kitWide: kitWide)
        let tracks = centresShortRow && !tiles.isEmpty ? min(tiles.count, columns) : columns
        WelcomeShortRow(columns: columns, tracks: tracks, spacing: pose.gutter) {
            LazyVGrid(columns: WelcomeLayout.posterColumns(tracks, pose: pose), spacing: WelcomeLayout.posterRowSpacing(for: pose)) {
                ForEach(tiles) { tile in
                    WelcomePosterTile(
                        tile: tile,
                        mode: part,
                        standing: session.standing(tile.seriesId, on: part),
                        answerLabel: answerLabel(tile),
                        seasonsLabel: Welcome.fill(welcome.watched.seasons, ["title": tile.title]),
                        onTap: { onTap(tile) },
                        onSeasons: { onSeasons(tile) }
                    )
                    .recordsSnapshotFrame("welcome-tile-\(tile.seriesId)")
                }
            }
        }
    }

    /// The tile's words (`WelcomeTileWords`) around its state's label.
    private func answerLabel(_ tile: WelcomeTile) -> String {
        guard let state = session.state(tile.seriesId) ?? tile.state,
              let words = session.words(tile.seriesId, on: part)
        else { return "" }
        return welcome.words(words, label: state.label)
    }
}

/// A grid's empty or offline words, centred.
struct WelcomeGridMessage: View {
    let title: String
    let detail: String

    var body: some View {
        VStack(spacing: Spacing.s6) {
            Text(verbatim: title)
                .kitFont(.body, weight: .medium)
                .foregroundStyle(.white)
                .multilineTextAlignment(.center)
            Text(verbatim: detail)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
                .multilineTextAlignment(.center)
        }
        .padding(.vertical, Spacing.s32)
    }
}
