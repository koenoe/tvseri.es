import AuthenticationServices
import Core
import SwiftUI

/// Every way in, Apple first (HIG: no smaller than the others, never below
/// the fold): Apple natively, then Google and the emailed code, each opening
/// its own way in in the browser sheet. One column of equal capsules.
struct SignInChoices: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var session
    @ScaledMetric(relativeTo: .subheadline) private var markSize: CGFloat = 16
    /// The browser sheet this column opened, for its spinner.
    @State private var opening: SignInMethod?

    var body: some View {
        VStack(spacing: 10) {
            AppleSignInButton()
                .recordsSnapshotFrame("sign-in-apple")
            choice(.google, title: .continueWithGoogle) {
                // Google's own mark, in its colours (its branding rules)
                Image(.googleG)
                    .resizable()
                    .scaledToFit()
                    .frame(width: markSize, height: markSize)
            }
            .recordsSnapshotFrame("sign-in-google")
            choice(.email, title: .continueWithEmail) {
                GlyphIcon(glyph: .inbox16, size: CapsuleSize.md.iconSize, textStyle: CapsuleSize.md.textStyle, weight: .medium)
            }
            .recordsSnapshotFrame("sign-in-email")
        }
    }

    private func choice<Mark: View>(
        _ method: SignInMethod,
        title: LocalizedStringResource,
        @ViewBuilder mark: () -> Mark
    ) -> some View {
        Button {
            opening = method
            Task {
                await model.signIn(with: session, via: method)
                opening = nil
            }
        } label: {
            HStack(spacing: CapsuleSize.md.iconGap) {
                if opening == method {
                    ProgressView()
                        .controlSize(.small)
                } else {
                    mark()
                        .accessibilityHidden(true)
                }
                Text(title)
            }
        }
        .buttonStyle(.glassCapsule(.md, leadingIcon: true, fullWidth: true))
        .disabled(model.isSigningIn)
    }
}
