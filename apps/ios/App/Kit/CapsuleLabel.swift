import SwiftUI

/// Icon + label for capsule buttons (`WatchlistCapsule`, `PickResult`,
/// `ToyCapsule`, `ToyOpenButton`, `FeatureOpenButton`): the icon 8 before the
/// words (`k-btn` gap), sized to `.callout` so it scales with Dynamic Type.
/// Typography comes from the enclosing capsule button style (`PrimaryCapsule`
/// or `BorderedCapsule`) so vertical leading is applied once.
struct CapsuleLabel: View {
    private let text: Text
    private let glyph: Glyph?
    /// An SF Symbol instead of a glyph: Apple's logo on its button.
    private var symbol: String?
    private let size: CapsuleSize

    init(title: LocalizedStringResource, glyph: Glyph, size: CapsuleSize = .sm) {
        self.text = Text(title)
        self.glyph = glyph
        self.size = size
    }

    init(title: LocalizedStringResource, symbol: String, size: CapsuleSize = .sm, isLoading: Bool = false) {
        self.text = Text(title)
        self.glyph = nil
        self.symbol = symbol
        self.size = size
        self.isLoading = isLoading
    }

    /// Busy: a spinner in the icon's place, at its size, so nothing moves
    /// (DESIGN.md, Loading).
    private var isLoading = false

    /// A fact after the label in meta white/60 at 400 (the web's
    /// `MarkSingle` `FACT`: Finished's "4 seasons").
    private var fact: String?

    /// A smaller icon and gap than the size's, where the web's own class
    /// sets them on its `Button` (`ConnectionButton`: Settings' 14 and 13 pt).
    private var iconSize: CGFloat?
    private var gap: CGFloat?

    init(verbatim: String, glyph: Glyph, size: CapsuleSize = .sm, fact: String? = nil, iconSize: CGFloat? = nil, gap: CGFloat? = nil) {
        self.text = Text(verbatim: verbatim)
        self.glyph = glyph
        self.size = size
        self.fact = fact
        self.iconSize = iconSize
        self.gap = gap
    }

    var body: some View {
        HStack(spacing: gap ?? size.iconGap) {
            icon
                .opacity(isLoading ? 0 : 1)
                .overlay {
                    if isLoading { ProgressView().controlSize(.mini) }
                }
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

    @ViewBuilder
    private var icon: some View {
        if let glyph {
            GlyphIcon(glyph: glyph, size: iconSize ?? size.iconSize, textStyle: size.textStyle, weight: .medium)
        } else if let symbol {
            GlyphIcon(systemName: symbol, size: size.iconSize, textStyle: size.textStyle, weight: .medium)
        }
    }
}
