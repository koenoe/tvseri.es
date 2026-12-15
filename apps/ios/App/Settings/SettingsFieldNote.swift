import SwiftUI

/// The caption under a field: plain white/60 for general notes, or the
/// username hint's icon + colour (spinner checking, cyan check available,
/// danger × refused, link saved).
struct SettingsFieldNote: View {
    let text: String
    var tone: UsernameTone = .plain

    enum UsernameTone {
        case plain, neutral, checking, ok, bad
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s6) {
            icon
            Text(text)
                .kitFont(.caption)
                .foregroundStyle(textColor)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    @ViewBuilder
    private var icon: some View {
        switch tone {
        case .plain:
            EmptyView()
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

    private var textColor: Color {
        switch tone {
        case .plain, .neutral, .checking: .white.opacity(0.6)
        case .ok: .white
        case .bad: Color(.danger)
        }
    }
}
