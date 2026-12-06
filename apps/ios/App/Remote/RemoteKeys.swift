import AuthenticationServices
import Core
import SwiftUI

/// The keys signed out, in `RemoteKey.signedOut`'s groups: the first as the
/// big key, each further group as a row (the web's tile Remote signed out:
/// Watched next episode, then Edit watch history, Add to favourites, Add to
/// watchlist). Each asks to sign in; the key pressed shows the spinner
/// while the sign-in runs, and the others ignore taps meanwhile without
/// looking off.
struct RemoteKeys: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @State private var pressed: RemoteKey?

    var body: some View {
        let groups = RemoteKey.signedOut
        VStack(spacing: Spacing.s8) {
            if let big = groups.first?.first {
                // Signed out nothing is known about the next episode: no
                // still and an empty meta line, as the web's.
                BigKey(title: big.title, glyph: big.glyph, state: state(of: big)) {
                    signIn(from: big)
                }
            }
            ForEach(groups.dropFirst(), id: \.self) { group in
                KeyRow {
                    ForEach(group, id: \.self) { key in
                        KeyButton(title: key.title, glyph: key.glyph, state: state(of: key)) {
                            signIn(from: key)
                        }
                    }
                }
            }
        }
    }

    private func state(of key: RemoteKey) -> RemoteKeyState {
        model.isSigningIn && pressed == key ? .pending : .ready
    }

    private func signIn(from key: RemoteKey) {
        guard !model.isSigningIn else { return }
        pressed = key
        Task { await model.signIn(with: webAuthenticationSession) }
    }
}
