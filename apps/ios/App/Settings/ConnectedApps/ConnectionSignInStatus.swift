import Core
import SwiftUI

/// The sign-in's line above the page: what to do (the hint), that the link
/// is being made, or why it wasn't, in the server's words. The line changes
/// in place; VoiceOver hears a refusal as it lands.
struct ConnectionSignInStatus: View {
    let stage: ConnectionSignIn.Stage
    let words: ConnectionCard.SignIn.Words

    var body: some View {
        // The frames' hint (closed `w2`, `s3`): a white/8 box at radius 16,
        // 16 in from the sides, its info mark (a spinner while it links)
        // 10 before the words
        HStack(alignment: .top, spacing: 10) {
            if stage == .linking {
                ProgressView()
                    .controlSize(.small)
                    .frame(width: 16, height: 20)
            } else {
                GlyphIcon(glyph: .info14, size: 16)
                    .foregroundStyle(refused ? Color(.danger) : .white.opacity(0.8))
                    .frame(height: 20)
                    .accessibilityHidden(true)
            }
            Text(verbatim: line)
                .kitFont(.meta)
                .foregroundStyle(refused ? Color(.danger) : .white.opacity(0.85))
                .fixedSize(horizontal: false, vertical: true)
                .contentTransition(.opacity)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 10)
        .padding(.horizontal, 14)
        .background(.white.opacity(0.08), in: .rect(cornerRadius: 16))
        .padding(.horizontal, Spacing.s16)
        .padding(.bottom, Spacing.s8)
        // The page never shows round the box: a solid ground, as the
        // frames draw it, and one blur fewer in the cover's first frame
        // (that frame landed late now and then, 27 ms at 60 Hz, 17 Dec)
        .frame(maxWidth: .infinity)
        .background(Color(.ground))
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
        case .signingIn: words.hint
        case .linking: words.linking
        case let .refused(notice): notice
        }
    }
}
