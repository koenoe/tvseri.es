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

    var body: some View {
        Button {
            Task { await model.signInWithApple() }
        } label: {
            CapsuleLabel(title: .continueWithApple, symbol: "applelogo", size: .md)
                .foregroundStyle(.black)
        }
        // Never dimmed: the kit's disabled look (white/20 under a black
        // title) isn't one of Apple's; the model takes one sign-in at a time.
        .buttonStyle(.primaryCapsule(.md, leadingIcon: true, fullWidth: fullWidth))
    }
}
