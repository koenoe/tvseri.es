import Core
import SwiftUI

/// Watched's "Stopped after Sn" picker for a series with more seasons than
/// fit as answers (`UpToSeasonSelector.compactLimit`): a season chip for
/// each but the last ("All of it" is the last) in the glass panel.
struct WelcomeSeasonStopPanel: View {
    let welcome: Welcome
    /// The seasons it may stop after: every offered one but the last.
    let seasons: [Int]
    let onPick: (Int) -> Void

    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.pose) private var pose

    private var columns: Int {
        if pose == .wide { return 6 }
        return horizontalSizeClass == .regular ? 4 : 3
    }

    var body: some View {
        WelcomeGlassPanel {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    Text(verbatim: welcome.watched.question)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                    Text(verbatim: welcome.watched.seasonNote)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.65))
                        .fixedSize(horizontal: false, vertical: true)
                }

                ChipGrid(count: seasons.count, columns: columns) {
                    WelcomeChipGhost(size: .season)
                } content: {
                    ForEach(seasons, id: \.self) { season in
                        Button {
                            onPick(season)
                        } label: {
                            WelcomeChip(label: Welcome.fill(welcome.watched.season, ["n": String(season)]), size: .season)
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }
}
