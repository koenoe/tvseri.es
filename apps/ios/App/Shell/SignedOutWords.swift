import AuthenticationServices
import Core
import SwiftUI

/// The words: code and kicker, headline, line, Sign in, the still's quote.
struct SignedOutWords: View {
    let line: LocalizedStringResource
    let showsCredit: Bool

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HStack(spacing: Spacing.s8) {
                    Text(verbatim: "S04E01")
                        .kitFont(.caption, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .padding(.horizontal, Spacing.s8)
                        .frame(minWidth: 54, minHeight: 22)
                        .background(.white.opacity(0.16), in: .rect(cornerRadius: 6))
                    Text(.signedOutKicker)
                        .kitFont(.overline)
                        .textCase(.uppercase)
                        .foregroundStyle(.white.opacity(0.8))
                }
                Text(.signedOutTitle)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(line)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
            }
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
            if showsCredit {
                StillCredit()
            }
        }
    }
}
