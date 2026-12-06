import AuthenticationServices
import Core
import SwiftUI

/// Home signed out (Signed out · Home first): Continue watching's header,
/// then one card where a member's next episodes would be: what signing in
/// gives, the screen's one white button, and that it makes an account.
struct SignedOutHomeCard: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SectionHeader(title: .continueWatching)
            Group {
                if pose == .closed {
                    VStack(alignment: .leading, spacing: Spacing.s16) {
                        words
                        VStack(spacing: Spacing.s12) {
                            button
                            Text(.newHereSigningIn)
                                .kitFont(.caption)
                                .foregroundStyle(.white.opacity(0.8))
                                .multilineTextAlignment(.center)
                        }
                    }
                } else {
                    // Open, the words and the button share one row.
                    HStack(spacing: Spacing.s24) {
                        words
                        Spacer(minLength: 0)
                        button.fixedSize()
                    }
                }
            }
            .padding(Spacing.s16)
            .background(.white.opacity(0.05), in: .rect(cornerRadius: 16))
        }
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(.signInToSeeYourSeries)
                .kitFont(.title3)
                .foregroundStyle(.white)
            Text(.signInToSeeYourSeriesBody)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
        }
    }

    private var button: some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            Text(.signInWithEmail)
        }
        .buttonStyle(.primaryCapsule)
        .disabled(model.isSigningIn)
    }
}
