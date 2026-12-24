import SwiftUI

/// The passes' small capsule (spec §1.7, the board's `.url .cap`): 36 tall,
/// taller with larger type, `meta` 500 with a 15 icon 6 before it; white on
/// ink, or tonal (white/14) on white. Its hit area reaches 44.
struct PassCapsule: ButtonStyle {
    enum Fill {
        case white
        case tonal
    }

    var fill: Fill = .tonal

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .kitFont(.meta, weight: .medium)
            .foregroundStyle(fill == .white ? Color(.ink) : .white)
            .padding(.leading, 10) // the board's 10 and 12; no token between 8 and 12
            .padding(.trailing, 12)
            .frame(minHeight: CapsuleSize.compact.scaledHeight(at: typeSize))
            .background(fill == .white ? AnyShapeStyle(.white) : AnyShapeStyle(.white.opacity(0.14)), in: .capsule)
            .contentShape(.capsule.inset(by: -4))
            .opacity(isEnabled ? 1 : 0.5)
            .kitPress(configuration.isPressed, animation: PassMotion.easeOut(0.14))
    }
}

/// `PassCapsule`'s label: the 15 glyph, then the words
struct PassCapsuleLabel: View {
    let words: String
    let glyph: Glyph

    var body: some View {
        HStack(spacing: Spacing.s6) {
            GlyphIcon(glyph: glyph, size: 15, weight: .medium)
                .accessibilityHidden(true)
            Text(verbatim: words)
        }
    }
}
