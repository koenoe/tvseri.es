import SwiftUI

/// The poster grid still to come, in the real grid's columns and gaps: the
/// step's loading, a page still to come, and the welcome's own skeleton.
struct WelcomePosterGhostGrid: View {
    /// Whether the grid's tiles carry a subline: a list that reads the
    /// member's services names the one a suggestion is on
    /// (`WelcomeList.readsServices`), a search the first air year
    let subline: Bool
    var count = 12

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let columns = WelcomeLayout.posterColumns(WelcomeLayout.columnCount(for: pose, kitWide: kitWide), pose: pose)
        LazyVGrid(columns: columns, spacing: WelcomeLayout.posterRowSpacing(for: pose)) {
            ForEach(0..<count, id: \.self) { _ in
                WelcomePosterGhost(subline: subline)
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}

/// One tile still to come: the poster's 2:3 and the caption's box
/// (`WelcomePosterCaption`), so the tile that lands takes its place exactly.
struct WelcomePosterGhost: View {
    let subline: Bool

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: WelcomePosterCaption.gap(for: pose)) {
            Ghost(shape: RoundedRectangle(cornerRadius: WelcomePosterTile.corner))
                .aspectRatio(2 / 3, contentMode: .fit)
            WelcomePosterCaption(content: .ghost(subline: subline))
        }
    }
}
