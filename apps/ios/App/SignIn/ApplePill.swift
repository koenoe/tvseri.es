import Core
import SwiftUI

/// "Continue with Apple": Apple's button drawn at Keep browsing's exact kit
/// size (`CapsuleSize.md`: 44 pt, 14 in on the logo side and 16 on the
/// other, `bodySm` 500, 16 pt logo, 8 apart), white with a black logo and
/// title (HIG custom buttons). The title keeps the kit's 14 pt, not the
/// HIG's 43% of the height (DESIGN.md, Sign in). Underneath it is the native
/// flow: one system sheet with Apple and the saved passkeys, Face ID, the
/// auth server's exchange.
struct ApplePill: View {
    var fullWidth = false

    @Environment(AppModel.self) private var model
    /// From the tap until Apple's sheet and the auth server have answered.
    @State private var isBusy = false

    var body: some View {
        Button {
            guard !model.isSigningIn else { return }
            isBusy = true
            Task {
                await model.signInWithApple()
                isBusy = false
            }
        } label: {
            CapsuleLabel(title: .continueWithApple, symbol: "applelogo", size: .md, isLoading: isBusy)
                .foregroundStyle(.black)
                .tint(.black)
        }
        .accessibilityValue(isBusy ? Text(.loading) : Text(verbatim: ""))
        .task { await model.prepareSignIn() }
        // Never dimmed: the kit's disabled look (white/20 under a black
        // title) isn't one of Apple's; the model takes one sign-in at a time.
        .buttonStyle(.primaryCapsule(.md, leadingIcon: true, fullWidth: fullWidth))
    }
}
