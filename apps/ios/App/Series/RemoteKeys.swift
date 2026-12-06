import AuthenticationServices
import Core
import SwiftUI

/// The keys: the big key, then a row of three, each asking to sign in.
struct RemoteKeys: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        VStack(spacing: Spacing.s8) {
            Button(action: signIn) {
                HStack(spacing: Spacing.s12) {
                    Image(Glyph.eye20.image(bold: false))
                        .foregroundStyle(Color.rkW40)
                        .frame(width: 112, height: 63)
                        .background(Color.rkKey, in: .rect(cornerRadius: 6))
                        .overlay(RoundedRectangle(cornerRadius: 6).strokeBorder(Color.rkLine, lineWidth: 1))
                    Text(.watchedNextEpisode)
                        .kitFont(.bodySm, weight: .medium)
                        .foregroundStyle(Color(.ground))
                    Spacer(minLength: 0)
                }
                .padding(Spacing.s12)
                .frame(minHeight: 104)
            }
            .buttonStyle(RemoteKeyStyle())
            HStack(spacing: Spacing.s8) {
                SmallKey(title: .editWatchHistory, glyph: .history20, action: signIn)
                SmallKey(title: .addToFavourites, glyph: .heart20, action: signIn)
                SmallKey(title: .addToWatchlist, glyph: .bookmark20, action: signIn)
            }
        }
        .disabled(model.isSigningIn)
    }

    private func signIn() {
        Task { await model.signIn(with: webAuthenticationSession) }
    }
}
