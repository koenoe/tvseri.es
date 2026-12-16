import SwiftUI

/// The caption under a field: white/60, or the username hint's tone.
/// Settings draws the words alone (`.settings`); the welcome's username step
/// leads them with the tone's glyph and colour (`.welcome`: a spinner while
/// checking, a cyan check when free, a danger × when refused, a link
/// otherwise).
struct SettingsFieldNote: View {
    let text: String
    var tone: UsernameTone = .neutral
    var style: SettingsFieldStyle = .settings

    enum UsernameTone {
        case neutral, checking, ok, bad
    }

    var body: some View {
        switch style {
        case .settings:
            words
                .foregroundStyle(.white.opacity(opacity))
        case .welcome:
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s6) {
                welcomeGlyph
                words
                    .foregroundStyle(welcomeColour)
            }
        }
    }

    private var words: some View {
        Text(text)
            .kitFont(.caption)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var opacity: Double {
        switch tone {
        case .neutral, .checking: 0.6
        case .ok: 0.85
        case .bad: 1
        }
    }

    @ViewBuilder
    private var welcomeGlyph: some View {
        switch tone {
        case .checking:
            ProgressView()
                .controlSize(.mini)
                .tint(.white.opacity(0.8))
                .accessibilityHidden(true)
        case .ok:
            GlyphIcon(glyph: .check13, size: 13)
                .foregroundStyle(Color.cyan)
                .accessibilityHidden(true)
        case .bad:
            GlyphIcon(glyph: .close16, size: 13)
                .foregroundStyle(Color(.danger))
                .accessibilityHidden(true)
        case .neutral:
            GlyphIcon(glyph: .link16, size: 13)
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityHidden(true)
        }
    }

    private var welcomeColour: Color {
        switch tone {
        case .neutral, .checking: .white.opacity(0.6)
        case .ok: .white
        case .bad: Color(.danger)
        }
    }
}
