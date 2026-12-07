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

    var body: some View {
        let people = me.knownCircle
        if !people.isEmpty {
            let maxNamed = kitWide ? 2 : 1
            let naming = me.namedCircle(maxNamed: maxNamed)
            Button(action: onOpenCircle) {
                HStack(spacing: Spacing.s8) {
                    GlyphIcon(systemName: "person.2", size: 13, textStyle: .footnote, weight: .medium)
                        .foregroundStyle(.white.opacity(0.6))
                        .accessibilityHidden(true)

                    HStack(spacing: Spacing.s6) {
                        ForEach(Array(naming.named.enumerated()), id: \.element.id) { index, person in
                            if index > 0 {
                                Text(verbatim: "·")
                                    .kitFont(.meta)
                                    .foregroundStyle(.white.opacity(0.4))
                                    .accessibilityHidden(true)
                            }
                            CircleNamedPerson(person: person)
                        }
                    }
                    .layoutPriority(1)

                    if naming.rest > 0 {
                        if variant == .card {
                            Spacer(minLength: Spacing.s8)
                            HStack(spacing: Spacing.s4) {
                                Text(verbatim: "+\(naming.rest) in your circle")
                                    .kitFont(.meta, weight: .medium)
                                    .lineLimit(1)
                                GlyphIcon(systemName: "chevron.right", size: 11, textStyle: .footnote, weight: .semibold)
                                    .accessibilityHidden(true)
                            }
                            .foregroundStyle(.white.opacity(0.75))
                            .fixedSize()
                        } else {
                            Text(verbatim: "+\(naming.rest) in your circle")
                                .kitFont(.caption, weight: .medium)
                                .foregroundStyle(.white.opacity(0.8))
                                .padding(.horizontal, Spacing.s8 + Spacing.s2)
                                .padding(.vertical, Spacing.s4)
                                .background(.white.opacity(0.08), in: .capsule)
                                .overlay {
                                    Capsule()
                                        .strokeBorder(.white.opacity(0.16), lineWidth: 1)
                                        .allowsHitTesting(false)
                                }
                                .fixedSize()
                        }
                    } else if variant == .card {
                        Spacer(minLength: 0)
                        GlyphIcon(systemName: "chevron.right", size: 11, textStyle: .footnote, weight: .semibold)
                            .foregroundStyle(.white.opacity(0.5))
                            .accessibilityHidden(true)
                    }
                }
                .frame(maxWidth: .infinity, minHeight: variant == .card ? 32 : 36, alignment: .leading)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(accessibilitySummary(people: people, naming: naming))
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

    var body: some View {
        HStack(spacing: Spacing.s4) {
            if let level = person.level, level != .unknown {
                TasteLevelMeter(level: level, compact: true)
            }
            Text(person.username)
                .kitFont(.meta, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
            Text(person.lineState)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.65))
                .lineLimit(1)
                .fixedSize()
        }
    }
}

/// The 6-step taste match meter (`LevelMeter.tsx`): compact 6 rising bars on
/// the inline chip, full bars in the Circle sheet.
struct TasteLevelMeter: View {
    let level: SeriesMe.TasteLevel
    var compact = false

    var body: some View {
        let filled = level.filledDots
        let barWidth: CGFloat = compact ? 2 : 2.5
        let gap: CGFloat = compact ? 1.5 : 2
        let baseHeight: CGFloat = compact ? 4 : 5
        let stepHeight: CGFloat = compact ? 1.2 : 1.5
        HStack(alignment: .bottom, spacing: gap) {
            ForEach(0..<6, id: \.self) { index in
                let active = index < filled
                RoundedRectangle(cornerRadius: 1)
                    .fill(active ? barColor : .white.opacity(0.2))
                    .frame(width: barWidth, height: baseHeight + CGFloat(index) * stepHeight)
            }
        }
        .accessibilityHidden(true)
    }

    private var barColor: Color {
        switch level {
        case .super, .veryHigh: .cyan
        case .high, .medium: .white.opacity(0.85)
        case .low, .veryLow, .unknown: .white.opacity(0.55)
        }
    }
}
