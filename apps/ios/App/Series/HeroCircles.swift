import AuthenticationServices
import Core
import SwiftUI

/// The hero's glass circles beside the ★: watched (eye), favourite (heart)
/// and watchlist (bookmark), at the web's sizes (`ActionButtons`, measured
/// in production): closed and held tall 40 pt circles 8 apart with 20 pt
/// glyphs and 44 pt targets reaching into the gaps; open wide (the web's
/// md, as Safari on the Duo is) 48 pt circles 12 apart with 24 pt glyphs.
/// Each symbol is fitted to the web glyph's drawn box, at white/75. The ⋯
/// lives in the bar (Menu · top-right per screen, A). Signed out each opens
/// the sign-in sheet, as the web's; signed in they wait for the marking
/// routes, so they aren't drawn yet.
struct HeroCircles: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.kitWide) private var wide

    var body: some View {
        if model.phase != .signedIn {
            let gap = wide ? Spacing.s12 : Spacing.s8
            GlassEffectContainer(spacing: gap) {
                HStack(spacing: gap) {
                    circle(.markWholeSeries, glyph: .eye24)
                    circle(.favourite, glyph: .heart24)
                    circle(.watchlist, glyph: .bookmark24)
                }
            }
            .disabled(model.isSigningIn)
        }
    }

    private func circle(_ title: LocalizedStringResource, glyph: Glyph) -> some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            GlyphIcon(glyph: glyph, fitting: glyph.drawn(at: wide ? 24 : 20))
                .foregroundStyle(.white.opacity(0.75))
        }
        .buttonStyle(.glassCircle(wide ? 48 : 40, roomy: wide))
        .accessibilityLabel(Text(title))
    }
}
