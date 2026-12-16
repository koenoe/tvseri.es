import Core
import SwiftUI

/// The sign-in's line above the page: what to do (the hint), that the link
/// is being made, or why it wasn't, in the server's words. The line changes
/// in place; VoiceOver hears a refusal as it lands.
struct ConnectionSignInStatus: View {
    let stage: ConnectionSignIn.Stage
    let words: ConnectionLinkCode.SignIn.Words

    var body: some View {
        HStack(spacing: Spacing.s8) {
            if stage == .linking {
                ProgressView()
                    .controlSize(.small)
            }
            Text(verbatim: line)
                .kitFont(.meta)
                .foregroundStyle(refused ? Color(.danger) : .white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
                .contentTransition(.opacity)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12)
        .background(.bar)
        .animation(.snappy(duration: 0.2), value: line)
        .accessibilityElement(children: .combine)
        .onChange(of: line) { _, now in
            if refused { AccessibilityNotification.Announcement(now).post() }
        }
    }

    private var refused: Bool {
        if case .refused = stage { true } else { false }
    }

    private var line: String {
        switch stage {
        case .minting, .signingIn: words.hint
        case .linking: words.linking
        case let .refused(notice): notice
        }
    }
}
