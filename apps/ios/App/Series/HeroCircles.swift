import AuthenticationServices
import Core
import SwiftUI

/// The hero's glass circles beside the ★: watched (eye), favourite (heart)
/// and watchlist (bookmark), 48 pt, 12 pt apart. The ⋯ lives in the bar
/// (Menu · top-right per screen, A). Signed out each opens the sign-in
/// sheet, as the web's; signed in they wait for the marking routes, so
/// they aren't drawn yet.
struct HeroCircles: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        if model.phase != .signedIn {
            GlassEffectContainer(spacing: Spacing.s12) {
                HStack(spacing: Spacing.s12) {
                    circle(.markWholeSeries, glyph: .eye24)
                    circle(.favourite, glyph: .heart24)
                    circle(.watchlist, glyph: .bookmark24)
                }
            }
            .disabled(model.isSigningIn)
        }
    }

    /// c48: a 48 pt glass circle, its 24 pt icon at white/80 (Guide · Buttons).
    private func circle(_ title: LocalizedStringResource, glyph: Glyph) -> some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            Image(glyph.image(bold: legibility == .bold))
                .foregroundStyle(.white.opacity(0.8))
                .frame(width: 48, height: 48)
                .glassEffect(.regular.interactive(), in: .circle)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(title))
    }
}
