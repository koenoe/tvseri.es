import Core
import SwiftUI

/// Your circle on a series page (`YourCircleRow.tsx` + `CircleNames.tsx` +
/// `LevelMeter.tsx`):
/// - `.card`: inside `SeenBeforePrompt` under a `white/10` hairline, with a
///   trailing `"+N in your circle ›"` link.
/// - `.line`: standalone row under `ProgressLine` once the Seen-before card is
///   gone, with a subtle `"+N in your circle"` outline pill.
struct CircleRow: View {
    enum Variant {
        case card
        case line
    }

    let me: SeriesMe
    let variant: Variant
    let onOpenCircle: () -> Void

    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    private static let circleIconBox = CGSize(width: 19, height: 12)

    var body: some View {
        let people = me.knownCircle
        if !people.isEmpty {
            let maxNamed = kitWide ? 2 : 1
            let naming = me.namedCircle(maxNamed: maxNamed)
            let hitPad: CGFloat = variant == .line ? (naming.rest > 0 ? 7 : 12) : 6
            Button(action: onOpenCircle) {
                if typeSize.isAccessibilitySize {
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        HStack(spacing: Spacing.s8) {
                            GlyphIcon(systemName: "person.2", fitting: Self.circleIconBox, textStyle: .footnote, weight: .medium)
                                .foregroundStyle(.white.opacity(0.6))
                                .accessibilityHidden(true)
                            VStack(alignment: .leading, spacing: Spacing.s4) {
                                ForEach(naming.named) { person in
                                    CircleNamedPerson(person: person, stateOpacity: variant == .card ? 0.7 : 0.8, wraps: true)
                                }
                            }
                        }
                        if naming.rest > 0 {
                            restView(naming.rest)
                        }
                    }
                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                    .contentShape(.rect)
                } else {
                    HStack(spacing: Spacing.s8 + Spacing.s2) {
                        GlyphIcon(systemName: "person.2", fitting: Self.circleIconBox, textStyle: .footnote, weight: .medium)
                            .foregroundStyle(.white.opacity(0.6))
                            .accessibilityHidden(true)

                        HStack(spacing: 7) {
                            ForEach(Array(naming.named.enumerated()), id: \.element.id) { index, person in
                                if index > 0 {
                                    Text(verbatim: "·")
                                        .kitFont(.meta)
                                        .foregroundStyle(.white.opacity(0.4))
                                        .accessibilityHidden(true)
                                }
                                CircleNamedPerson(person: person, stateOpacity: variant == .card ? 0.7 : 0.8, wraps: false)
                            }
                        }
                        .layoutPriority(1)

                        if naming.rest > 0 {
                            if variant == .card {
                                Spacer(minLength: Spacing.s8)
                            }
                            restView(naming.rest)
                        }
                    }
                    .frame(maxWidth: .infinity, minHeight: variant == .card ? 24 : 20, alignment: .leading)
                    .padding(.vertical, hitPad)
                    .contentShape(.rect)
                    .padding(.vertical, -hitPad)
                }
            }
            .buttonStyle(.plain)
            .accessibilityLabel(accessibilitySummary(people: people, naming: naming))
        }
    }

    @ViewBuilder
    private func restView(_ rest: Int) -> some View {
        if variant == .card {
            HStack(spacing: Spacing.s4) {
                Text(verbatim: "+\(rest) in your circle")
                    .kitFont(.meta, weight: .medium)
                    .lineLimit(1)
                GlyphIcon(systemName: "chevron.right", size: 11, textStyle: .footnote, weight: .semibold)
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white.opacity(0.75))
            .fixedSize()
        } else {
            Text(verbatim: "+\(rest) in your circle")
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white.opacity(0.8))
                .padding(.horizontal, Spacing.s12)
                .padding(.vertical, Spacing.s4)
                .frame(minHeight: 30)
                .overlay {
                    Capsule()
                        .strokeBorder(.white.opacity(0.16), lineWidth: 1)
                        .allowsHitTesting(false)
                }
                .fixedSize()
        }
    }

    private func accessibilitySummary(
        people: [SeriesMe.CirclePerson],
        naming: (named: [SeriesMe.CirclePerson], rest: Int)
    ) -> String {
        let parts = naming.named.map { "\($0.username) \($0.lineState)" }
        let joined = parts.joined(separator: ", ")
        if naming.rest > 0 {
            return "Your circle: \(joined), plus \(naming.rest) more"
        }
        return "Your circle: \(joined)"
    }
}

/// One person inline on `CircleRow`: taste meter + bold white username +
/// non-truncating state verb ("likes it", "stopped after S1").
private struct CircleNamedPerson: View {
    let person: SeriesMe.CirclePerson
    let stateOpacity: Double
    var wraps = false

    var body: some View {
        HStack(spacing: 7) {
            if let level = person.level, level != .unknown {
                TasteLevelMeter(level: level, compact: true)
            }
            Text(person.username)
                .kitFont(.meta, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(wraps ? nil : 1)
            Text(person.lineState)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(stateOpacity))
                .lineLimit(wraps ? nil : 1)
                .fixedSize(horizontal: !wraps, vertical: wraps)
        }
    }
}

/// The 6-step taste match meter (`LevelMeter.tsx` + `levels.ts`):
/// exact web hex palette (`#8fdc5a` Super down to `#e8857a` Very low) and
/// exact rising bar heights (`chip` on inline row, `row` in Circle sheet).
struct TasteLevelMeter: View {
    let level: SeriesMe.TasteLevel
    var compact = false

    private static let chipHeights: [CGFloat] = [5, 6, 7, 8, 9, 10]
    private static let rowHeights: [CGFloat] = [7, 8, 9, 11, 12, 13]

    var body: some View {
        let filled = level.filledDots
        let barWidth: CGFloat = compact ? 3 : 4
        let gap: CGFloat = compact ? 1.5 : 2
        let heights = compact ? Self.chipHeights : Self.rowHeights
        HStack(alignment: .bottom, spacing: gap) {
            ForEach(0..<6, id: \.self) { index in
                let active = index < filled
                RoundedRectangle(cornerRadius: 1.5)
                    .fill(active ? Self.color(for: level) : .white.opacity(0.14))
                    .frame(width: barWidth, height: heights[index])
            }
        }
        .accessibilityHidden(true)
    }

    static func color(for level: SeriesMe.TasteLevel) -> Color {
        switch level {
        case .super: Color(.sRGB, red: 143 / 255, green: 220 / 255, blue: 90 / 255)
        case .veryHigh: Color(.sRGB, red: 180 / 255, green: 218 / 255, blue: 85 / 255)
        case .high: Color(.sRGB, red: 223 / 255, green: 208 / 255, blue: 90 / 255)
        case .medium: Color(.sRGB, red: 242 / 255, green: 185 / 255, blue: 95 / 255)
        case .low: Color(.sRGB, red: 255 / 255, green: 143 / 255, blue: 74 / 255)
        case .veryLow: Color(.sRGB, red: 232 / 255, green: 133 / 255, blue: 122 / 255)
        case .unknown: .white.opacity(0.75)
        }
    }
}
