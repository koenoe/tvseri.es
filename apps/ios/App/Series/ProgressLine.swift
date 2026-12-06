import AuthenticationServices
import Core
import SwiftUI

/// The hero's progress line signed out (the web's `ProgressBar` with
/// `SizeFacts`; Guide · Components, Progress; Show · states, Signed out):
/// the empty 4 pt track (nothing watched), then the series' size in `meta`
/// white/60, facts 6 apart around " · ", ending in an 11 pt chevron; one
/// 44 pt button which, signed out, asks to sign in (the web's
/// `promptSignIn`). The facts come from the server.
struct ProgressLine: View {
    /// "47 episodes", "26h 51m in all", as the server words them.
    let facts: [String]

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    var body: some View {
        Button {
            Task { await model.signIn(with: webAuthenticationSession) }
        } label: {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Capsule()
                    .fill(.white.opacity(0.12))
                    .frame(height: 4)
                HStack(spacing: Spacing.s4) {
                    Text(facts.joined(separator: " · "))
                        .kitFont(.meta)
                        .monospacedDigit()
                        .lineLimit(1)
                    GlyphIcon(systemName: "chevron.right", size: 11)
                        .accessibilityHidden(true)
                }
                .foregroundStyle(.white.opacity(0.6))
            }
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(model.isSigningIn)
        .accessibilityLabel(Text(verbatim: (["Watch history"] + [facts.joined(separator: " · ")]).filter { !$0.isEmpty }.joined(separator: ": ")))
    }
}
