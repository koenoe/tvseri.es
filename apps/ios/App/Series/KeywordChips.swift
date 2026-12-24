import Core
import SwiftUI

/// The web's keyword chips (`ChipCloud`; Guide · Components, Keyword chips):
/// 32 tall, 12 in, `caption` 500 on white/3.5 with a 1 pt white/5 edge; 8
/// across and 12 down (8 down in a landing's cloud), each a 44 pt target. A chip that opens a page (a
/// series' keyword of a theme's set, a landing's theme or sub-genre) is
/// white; a plain one white/60, so the ones that lead somewhere stand out,
/// as the web's.
struct KeywordChips: View {
    private let chips: [LandingLink]
    private let label: LocalizedStringResource
    private let lineSpacing: CGFloat

    /// 12 down under a series' keywords; a landing's and an index's chip
    /// cloud wraps 8 down (the web's `ChipCloud`, `gap-2`).
    init(_ chips: [LandingLink], label: LocalizedStringResource = .keywords, lineSpacing: CGFloat = Spacing.s12) {
        self.chips = chips
        self.label = label
        self.lineSpacing = lineSpacing
    }

    /// A landing's and an index's: only those with a page to open.
    init(related chips: [LandingChip]) {
        self.init(
            chips.map { LandingLink(text: $0.label, target: $0.target) }.filter { $0.target != nil },
            label: .landingRelated,
            lineSpacing: Spacing.s8
        )
    }

    var body: some View {
        if !chips.isEmpty {
            FlowLayout(spacing: Spacing.s8, lineSpacing: lineSpacing) {
                ForEach(Array(chips.enumerated()), id: \.offset) { _, chip in
                    if let route = chip.target.flatMap(DiscoverRoute.init) {
                        NavigationLink(value: route) { face(chip.text, linked: true) }
                            .buttonStyle(Self.linkStyle)
                    } else {
                        face(chip.text, linked: false)
                    }
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(Text(label))
        }
    }

    /// A linked chip dims pressed (the web's hover); its 32 pt face reaches
    /// 6 up and down into the row gap for a 44 pt target.
    private static let linkStyle = InlineLinkStyle(top: 6, bottom: 6, side: 0)

    private func face(_ text: String, linked: Bool) -> some View {
        Text(text)
            .kitFont(.caption, weight: .medium)
            .foregroundStyle(.white.opacity(linked ? 1 : 0.6))
            .lineLimit(1)
            .padding(.horizontal, Spacing.s12)
            .frame(height: 32)
            .background(.white.opacity(0.035), in: .capsule)
            .overlay { Capsule().strokeBorder(.white.opacity(0.05), lineWidth: 1) }
    }
}
