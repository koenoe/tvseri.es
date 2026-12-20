import SwiftUI

/// The update screen as drawn, on one of its classics.
struct UpdateScreen: View {
    let still: UpdateStill

    @Environment(\.pose) private var pose
    @Environment(\.openURL) private var openURL

    var body: some View {
        SceneStage(ground: still.ground, credit: still.credit, stillHeight: still.height(pose)) {
            FocalStillImage(bundled: still.image, focalPoint: still.focalPoint(pose))
        } words: {
            VStack(alignment: .leading, spacing: 0) {
                SceneHeading(
                    // 426, the server's answer to a build it no longer takes.
                    code: "S04E26",
                    kicker: String(localized: .updateKicker),
                    title: String(localized: still.headline),
                    line: String(localized: .updateBody)
                )
                Button(.update) { openURL(StorePage.url) }
                    .buttonStyle(.primaryCapsule(.md))
                    .padding(.top, 22)
                if pose != .wide {
                    StillCredit(quote: nil, credit: still.credit)
                        .padding(.top, Spacing.s20)
                }
            }
            .recordsSnapshotFrame("update-words")
        }
        .floatingWordmark()
    }
}
