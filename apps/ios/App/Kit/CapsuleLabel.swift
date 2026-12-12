import SwiftUI

/// Icon + label for capsule buttons (`WatchlistCapsule`, `PickResult`,
/// `ToyCapsule`, `ToyOpenButton`, `FeatureOpenButton`): the icon 8 before the
/// words (`k-btn` gap), sized to `.callout` so it scales with Dynamic Type.
/// Typography comes from the enclosing capsule button style (`PrimaryCapsule`
/// or `BorderedCapsule`) so vertical leading is applied once.
struct CapsuleLabel: View {
    private let text: Text
    private let glyph: Glyph
    private let size: CapsuleSize

    init(title: LocalizedStringResource, glyph: Glyph, size: CapsuleSize = .sm) {
        self.text = Text(title)
        self.glyph = glyph
        self.size = size
    }

    /// A fact after the label in meta white/60 at 400 (the web's
    /// `MarkSingle` `FACT`: Finished's "4 seasons").
    private var fact: String?

    init(verbatim: String, glyph: Glyph, size: CapsuleSize = .sm, fact: String? = nil) {
        self.text = Text(verbatim: verbatim)
        self.glyph = glyph
        self.size = size
        self.fact = fact
    }

    var body: some View {
        HStack(spacing: size.iconGap) {
            GlyphIcon(glyph: glyph, size: size.iconSize, textStyle: size.textStyle, weight: .medium)
                .accessibilityHidden(true)
            text
            if let fact, !fact.isEmpty {
                Text(verbatim: fact)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
        .lineLimit(1)
    }
}
