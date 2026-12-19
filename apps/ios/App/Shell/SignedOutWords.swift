import Core
import SwiftUI

/// The words for Option A's signed-out You screen: `S04E01 · SIGN IN NEEDED`,
/// scene headline, body, Apple's button beside the Liquid Glass `Keep
/// browsing` capsule (stacked full width closed), the line to the other ways
/// to sign in under them, and inline credit when not open wide.
struct SignedOutWords: View {
    let signIn: AppScenes.SignIn
    let scene: AppScenes.SignInScene
    let showsCredit: Bool
    let onKeepBrowsing: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            SceneHeading(code: signIn.code, kicker: signIn.kicker, title: scene.title, line: scene.body)

            VStack(alignment: .leading, spacing: 0) {
                Group {
                    if pose == .closed {
                        VStack(alignment: .leading, spacing: 10) {
                            actions(fullWidth: true)
                        }
                    } else {
                        ViewThatFits(in: .horizontal) {
                            HStack(spacing: 10) {
                                actions(fullWidth: false)
                            }
                            VStack(alignment: .leading, spacing: 10) {
                                actions(fullWidth: true)
                            }
                        }
                    }
                }
                // The line's words sit 14 under the pair; its target reaches
                // 12 past them each way (`InlineLinkStyle`).
                OtherWaysLine()
                    .padding(.top, 14)
            }
            .padding(.top, 22)

            if showsCredit {
                StillCredit(quote: scene.quote, credit: scene.credit, alignment: .leading)
                    .padding(.top, Spacing.s20)
            }
        }
    }

    @ViewBuilder
    private func actions(fullWidth: Bool) -> some View {
        if model.config.signIn.offersApple {
            ApplePill(fullWidth: fullWidth)
                .recordsSnapshotFrame("sign-in-apple")
        }
        Button(action: onKeepBrowsing) {
            CapsuleLabel(verbatim: signIn.secondaryAction, glyph: .home22, size: .md)
        }
        .buttonStyle(.glassCapsule(.md, leadingIcon: true, fullWidth: fullWidth))
        .recordsSnapshotFrame("keep-browsing")
    }
}
