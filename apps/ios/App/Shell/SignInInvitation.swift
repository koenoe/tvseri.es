import AuthenticationServices
import Core
import SwiftUI

// Provisional: no signed-out board for Calendar or Library yet; kit tokens only.
/// What a tab that needs an account shows signed out: one line saying what
/// signing in gives, and Sign in.
struct SignInInvitation: View {
    let line: LocalizedStringResource
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Text(line)
                .kitFont(.body)
                .foregroundStyle(.white.opacity(0.8))
            Button {
                Task { await model.signIn(with: webAuthenticationSession) }
            } label: {
                if model.isSigningIn {
                    ProgressView().tint(Color(.ink))
                } else {
                    Text(.signIn)
                }
            }
            .buttonStyle(.primaryCapsule)
            .disabled(model.isSigningIn)
            .accessibilityLabel(Text(.signIn))
        }
        .frame(maxWidth: Spacing.readingWidth, alignment: .leading)
        .endsBeforeFold()
    }
}
