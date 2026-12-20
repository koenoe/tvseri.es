import Core
import SwiftUI

/// The update screen as drawn, on one of its classics.
struct UpdateScreen: View {
    let scene: AppScenes.UpdateScene
    let still: AppScenes.HeadlineStill

    @Environment(\.pose) private var pose
    @Environment(\.openURL) private var openURL

    var body: some View {
        let picture = UpdateStill(rawValue: still.id)
        let focal = CSSObjectPosition.parse(pose == .wide ? still.position : still.phonePosition)
        SceneStage(
            ground: Color(ink: still.ground),
            quote: still.quote,
            credit: still.credit,
            stillHeight: UpdateStill.height(picture, pose)
        ) {
            FocalStillImage(
                backdrop: picture == nil ? still.backdrop : nil,
                bundled: picture?.image,
                focalPoint: UnitPoint(x: focal.x, y: focal.y)
            )
        } words: {
            VStack(alignment: .leading, spacing: 0) {
                SceneHeading(code: scene.code, kicker: scene.kicker, title: still.headline, line: scene.body)
                Button(scene.action) { openURL(StorePage.url) }
                    .buttonStyle(.primaryCapsule(.md))
                    .padding(.top, 22)
                if pose != .wide {
                    StillCredit(quote: still.quote, credit: still.credit)
                        .padding(.top, Spacing.s20)
                }
            }
            .recordsSnapshotFrame("update-words")
        }
        .floatingWordmark()
    }
}
