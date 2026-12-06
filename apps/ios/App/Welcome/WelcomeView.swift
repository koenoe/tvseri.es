import AuthenticationServices
import Core
import SwiftUI

// Provisional: no Welcome board on the Duo canvas yet; plain kit tokens only.
/// The signed-out app: the name, what it does, and Sign in. Sign-in opens the
/// auth server's pages in a private browser session and comes back through
/// the https callback (`/sign-in/ios`).
struct WelcomeView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        FullScreenMessage {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                Text(verbatim: "tvseri.es")
                    .kitFont(.display)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(.welcomeLine)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
                if model.notice == .accountDeleted {
                    AccountDeletedNotice()
                        .padding(.top, Spacing.s16)
                }
            }
        } action: {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                if let error = model.signInError {
                    SignInErrorLine(error: error)
                }
                Button(action: signIn) {
                    if model.isSigningIn {
                        ProgressView().tint(Color(.ink))
                    } else {
                        Text(.signIn)
                    }
                }
                .buttonStyle(.primaryCapsule)
                .disabled(model.isSigningIn)
                .accessibilityLabel(Text(.signIn))
                Text(.signInNote)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
        .onChange(of: model.signInError) { _, error in
            // Focus stays on Sign in; the line above it is read out.
            if let error {
                AccessibilityNotification.Announcement(String(localized: SignInErrorLine(error: error).message)).post()
            }
        }
    }

    private func signIn() {
        Task {
            await model.signIn { url in
                do {
                    return try await webAuthenticationSession.authenticate(
                        using: url,
                        callback: .https(host: model.callbackHost, path: SignInRequest.callbackPath),
                        // No cookies shared with Safari: nothing to ask the
                        // member about, and nothing left behind on sign-out.
                        preferredBrowserSession: .ephemeral,
                        additionalHeaderFields: [:]
                    )
                } catch ASWebAuthenticationSessionError.canceledLogin {
                    return nil
                }
            }
        }
    }
}

#if DEBUG
#Preview {
    WelcomeView()
        .environment(DemoServices.model(.signedOut))
}
#endif
