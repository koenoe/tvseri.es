import AuthenticationServices
import Core
import SwiftUI

/// The words for Option A's signed-out You screen: `S04E01 · SIGN IN NEEDED`,
/// scene headline, body, size-matched primary white `Sign in` capsule + Liquid
/// Glass `Keep browsing` capsule, and inline credit when not open wide.
struct SignedOutWords: View {
    let signIn: AppScenes.SignIn
    let scene: AppScenes.SignInScene
    let showsCredit: Bool
    let onKeepBrowsing: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @ScaledMetric(relativeTo: .title) private var headlineSizeClosed: CGFloat = 28
    @ScaledMetric(relativeTo: .title) private var headlineSizeExpanded: CGFloat = 32
    @ScaledMetric(relativeTo: .body) private var bodySize: CGFloat = 15

    var body: some View {
        let headlineSize = pose == .closed ? headlineSizeClosed : headlineSizeExpanded

        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HStack(spacing: 10) {
                    Text(verbatim: signIn.code)
                        .kitFont(.caption, weight: .semibold)
                        .monospacedDigit()
                        .tracking(0.24)
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s8)
                        .frame(minWidth: 54, minHeight: 22)
                        .background(.white.opacity(0.16), in: RoundedRectangle(cornerRadius: 6))
                    Text(signIn.kicker)
                        .kitFont(.overline)
                        .textCase(.uppercase)
                        .foregroundStyle(.white.opacity(0.8))
                }
                Text(scene.title)
                    .font(.custom(KitFont.Face.inter.name, size: headlineSize, relativeTo: .title))
                    .fontWeight(.bold)
                    .tracking(-0.02 * headlineSize)
                    .lineSpacing(4)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(scene.body)
                    .font(.custom(KitFont.Face.inter.name, size: bodySize, relativeTo: .body))
                    .lineSpacing(4)
                    .foregroundStyle(.white.opacity(0.8))
            }

            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) {
                    actionButtons(fullWidth: false)
                }
                VStack(alignment: .leading, spacing: 10) {
                    actionButtons(fullWidth: true)
                }
            }
            .padding(.top, 22)

            if showsCredit {
                StillCredit(quote: scene.quote, credit: scene.credit, alignment: .leading)
                    .padding(.top, Spacing.s20)
            }
        }
    }

    @ViewBuilder
    private func actionButtons(fullWidth: Bool) -> some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            if model.isSigningIn {
                HStack(spacing: Spacing.s8) {
                    ProgressView().tint(Color(.ink))
                    Text(signIn.primaryAction)
                }
                .lineLimit(1)
            } else {
                CapsuleLabel(verbatim: signIn.primaryAction, glyph: .userRound22, size: .md)
            }
        }
        .buttonStyle(.primaryCapsule(.md, leadingIcon: true, fullWidth: fullWidth))
        .disabled(model.isSigningIn)
        .accessibilityLabel(Text(signIn.primaryAction))

        Button(action: onKeepBrowsing) {
            CapsuleLabel(verbatim: signIn.secondaryAction, glyph: .home22, size: .md)
        }
        .buttonStyle(.glassCapsule(.md, leadingIcon: true, fullWidth: fullWidth))
    }
}
