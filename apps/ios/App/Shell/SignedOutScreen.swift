import Core
import SwiftUI

/// The Option A rotating Sign-In screen shown on the Library tab when signed out
/// (`S04E01 · SIGN IN NEEDED`). Keeps one view tree across all three Duo poses
/// (Closed, Held Tall, Open Wide) matching `tvseries-ios-signed-out-signin-explorations.html`.
struct SignedOutScreen: View {
    let signIn: AppScenes.SignIn
    let scene: AppScenes.SignInScene
    var onKeepBrowsing: () -> Void = {}

    @Environment(\.pose) private var pose
    @Environment(\.openSettings) private var openSettings
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let focal = CSSObjectPosition.parse(pose == .wide ? scene.position : scene.phonePosition)
        SceneStage(ground: Color(ink: scene.ground), quote: scene.quote, credit: scene.credit) {
            FocalStillImage(
                backdrop: scene.backdrop,
                bundled: scene.id == "severance" ? .stillSeverance : nil,
                focalPoint: UnitPoint(x: focal.x, y: focal.y)
            )
        } words: {
            SignedOutWords(
                signIn: signIn,
                scene: scene,
                showsCredit: pose != .wide,
                onKeepBrowsing: onKeepBrowsing
            )
            .recordsSnapshotFrame("signed-out-words")
        }
        // Signed out, Settings (Sign in, Privacy, Acknowledgements) is
        // reached from here: the one item on this screen's bar (audit SH7).
        .tabToolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { openSettings() } label: {
                    Label(.settings, glyph: .settings22, bold: legibility == .bold)
                }
            }
        }
        // Home's spot, level with the top-right controls.
        .floatingWordmark()
        .ignoresSafeArea(.keyboard)
    }
}
