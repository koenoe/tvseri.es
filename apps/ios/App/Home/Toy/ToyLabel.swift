import SwiftUI

/// A toy's own label ("Connected by", "What's on"): the boards'
/// `k-meta-item k-overline k-c-60`, its 14 pt icon 6 from the overline words.
struct ToyLabel: View {
    private let icon: Glyph?
    private let systemName: String?
    let title: String

    init(icon: Glyph, title: String) {
        self.icon = icon
        self.systemName = nil
        self.title = title
    }

    init(systemName: String, title: String) {
        self.icon = nil
        self.systemName = systemName
        self.title = title
    }

    var body: some View {
        HStack(spacing: Spacing.iconGap) {
            if let systemName {
                GlyphIcon(systemName: systemName, size: 16, textStyle: .subheadline)
                    .accessibilityHidden(true)
            } else if let icon {
                GlyphIcon(glyph: icon, textStyle: .subheadline)
                    .accessibilityHidden(true)
            }
            Text(verbatim: title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.6))
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}
