import Core
import SwiftUI

/// The words for Option A's signed-out You screen: `S04E01 · SIGN IN NEEDED`,
/// scene headline, body, every way in (`SignInChoices`: Apple, Google, email)
/// over the Liquid Glass `Keep browsing` capsule, and inline credit when not
/// open wide.
struct SignedOutWords: View {
    let signIn: AppScenes.SignIn
    let scene: AppScenes.SignInScene
    let showsCredit: Bool
    let onKeepBrowsing: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let headlineSize: CGFloat = pose == .closed ? 28 : 32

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
                // The board's 28 / 32 bold over the web's `text-title-1`
                // (24, 32 from md). Through the kit: a size scaled once with
                // Dynamic Type (a scaled metric under `relativeTo` scaled it
                // twice) and the weight Inter really draws.
                Text(scene.title)
                    .kitFont(.title1, weight: .bold, size: headlineSize, lineHeight: headlineSize + 4, tracking: -0.02)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                // The web's `ErrorState` body: `text-body text-white/80`.
                Text(scene.body)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
            }

            VStack(alignment: .leading, spacing: Spacing.s16) {
                // One column of equal ways in, no wider than a phone's, so
                // the capsules never stretch across a wide pane.
                SignInChoices()
                    .frame(maxWidth: Self.choicesWidth)
                Button(action: onKeepBrowsing) {
                    CapsuleLabel(verbatim: signIn.secondaryAction, glyph: .home22, size: .md)
                }
                .buttonStyle(.glassCapsule(.md, leadingIcon: true))
            }
            .padding(.top, 22)

            if showsCredit {
                StillCredit(quote: scene.quote, credit: scene.credit, alignment: .leading)
                    .padding(.top, Spacing.s20)
            }
        }
    }

    /// The ways in's column: the closed display's, 360 pt.
    private static let choicesWidth: CGFloat = 360
}
