import SwiftUI

/// Continue watching's Up next card and In progress lane: side by side open
/// wide, the card in the leading pane, the lane beside it equal height to the
/// card at 3 rows (`stretchLane`) and its rows' height when fewer than 3;
/// stacked closed and held tall. One `AnyLayout` whose children never change
/// with the pose, so a fold re-lays out the same card: its state and its glass
/// bake (`BakedGlassImage.last`) carry through, where an `if` would build a
/// new card with bare glass (DESIGN.md, One view tree across poses).
struct ContinueWatchingPanes<Card: View, Lane: View>: View {
    let sideBySide: Bool
    let stretchLane: Bool
    let card: Card
    let lane: Lane?

    @Environment(\.leadingPane) private var leadingPane

    init(
        sideBySide: Bool,
        stretchLane: Bool = false,
        @ViewBuilder card: () -> Card,
        lane: Lane?
    ) {
        self.sideBySide = sideBySide
        self.stretchLane = stretchLane
        self.card = card()
        self.lane = lane
    }

    var body: some View {
        let layout = sideBySide
            ? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.foldGap))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s12))
        // Stacked, every frame below is nil: it sizes as its content.
        let fill: CGFloat? = sideBySide ? .infinity : nil
        let laneMaxHeight: CGFloat? = sideBySide && stretchLane ? .infinity : nil
        layout {
            // Named for the loading-parity test: the section and its ghost
            // share these panes.
            card
                .frame(width: sideBySide ? leadingPane : nil)
                .frame(maxHeight: fill, alignment: .top)
                .recordsSnapshotFrame("continue-card")
            if let lane {
                lane
                    .frame(maxWidth: fill, maxHeight: laneMaxHeight, alignment: .top)
                    .recordsSnapshotFrame("continue-lane")
            }
        }
        .fixedSize(horizontal: false, vertical: sideBySide)
    }
}
