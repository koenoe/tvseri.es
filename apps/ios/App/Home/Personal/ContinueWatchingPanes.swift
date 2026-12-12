import SwiftUI

/// Continue watching's Up next card and In progress lane: side by side open
/// wide, the card in the leading pane and the row as tall as the taller of
/// the two, both drawn that tall (the web's `lg:items-stretch`); stacked closed and held tall, with the footer under them. One
/// `AnyLayout` whose children never change with the pose, so a fold re-lays
/// out the same card: its state and its glass bake (`BakedGlassImage.last`)
/// carry through, where an `if` would build a new card with bare glass
/// (DESIGN.md, One view tree across poses).
struct ContinueWatchingPanes<Card: View, Lane: View, Footer: View>: View {
    let sideBySide: Bool
    let card: Card
    let lane: Lane?
    let footer: Footer

    @Environment(\.leadingPane) private var leadingPane

    init(
        sideBySide: Bool,
        @ViewBuilder card: () -> Card,
        lane: Lane?,
        @ViewBuilder footer: () -> Footer
    ) {
        self.sideBySide = sideBySide
        self.card = card()
        self.lane = lane
        self.footer = footer()
    }

    var body: some View {
        let layout = sideBySide
            ? AnyLayout(HStackLayout(alignment: .top, spacing: Spacing.foldGap))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s12))
        // Stacked, every frame below is nil: it sizes as its content.
        let fill: CGFloat? = sideBySide ? .infinity : nil
        layout {
            // Named for the loading-parity test: the section and its ghost
            // share these panes.
            card
                .frame(width: sideBySide ? leadingPane : nil)
                .frame(maxHeight: fill, alignment: .top)
                .recordsSnapshotFrame("continue-card")
            if let lane {
                // The lane's own panel, measured before the frame that offers
                // it the row's height: beside the card it takes that height
                // itself (`InProgressLane.besideCard`).
                lane.recordsSnapshotFrame("continue-lane")
                    .frame(maxWidth: fill, maxHeight: fill, alignment: .top)
            }
            footer
        }
        .fixedSize(horizontal: false, vertical: sideBySide)
    }
}
