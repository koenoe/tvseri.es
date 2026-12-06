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

    var body: some View {
        if model.phase != .signedIn {
            GlassEffectContainer(spacing: Spacing.s12) {
                HStack(spacing: Spacing.s12) {
                    circle(.markWholeSeries, systemImage: "eye")
                    circle(.favourite, systemImage: "heart")
                    circle(.watchlist, systemImage: "bookmark")
                }
            }
            .disabled(model.isSigningIn)
        }
    }

    private func circle(_ title: LocalizedStringResource, systemImage: String) -> some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            Image(systemName: systemImage)
                .font(.system(size: 18, weight: .regular))
                .foregroundStyle(.white)
                .frame(width: 48, height: 48)
                .glassEffect(.regular.interactive(), in: .circle)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(title))
    }
}
