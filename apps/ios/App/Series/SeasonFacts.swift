import Core
import SwiftUI

/// The season line's facts, in the web's order: the date, the count, the
/// last fact (a time, complete, or the one pink phrase), the binge day and
/// what was skipped.
struct SeasonFacts: View {
    let facts: Season.Facts

    var body: some View {
        if !facts.date.isEmpty {
            MetaItem(text: facts.date, glyph: .calendar13)
        }
        if !facts.count.isEmpty {
            MetaItem(text: facts.count, glyph: .season13)
        }
        if let last = facts.last, last.kind != .unknown || !last.text.isEmpty {
            if last.kind == .eye {
                HStack(spacing: Spacing.iconGap) {
                    GlyphIcon(systemName: "eye.fill", size: 13, textStyle: .footnote, weight: .medium)
                        .foregroundStyle(.white.opacity(0.7))
                        .accessibilityHidden(true)
                    Text(last.text)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            } else {
                MetaItem(text: last.text, glyph: Self.glyph(last.kind), color: last.kind == .pink ? .pinkLight : .white.opacity(0.6))
            }
        }
        if let binge = facts.binge {
            MetaItem(text: binge, glyph: .binge13)
        }
        if let skipped = facts.skipped {
            MetaItem(text: skipped, glyph: .skipped13)
        }
    }

    private static func glyph(_ kind: Season.Last.Kind) -> Glyph? {
        switch kind {
        case .clock, .pink: .clock13
        case .eye: .eye13
        case .unknown: nil
        }
    }
}
