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
            let hitPad: CGFloat = variant == .line ? 12 : 6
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
                    // A name is never cut for the count (owner, 11 Dec): short
                    // of room "+N in your circle" drops to "+N", then goes;
                    // the row still opens the circle. Cut only as the last resort.
                    ViewThatFits(in: .horizontal) {
                        line(naming, rest: .full)
                        line(naming, rest: .short)
                        line(naming, rest: .none)
                        line(naming, rest: .none, cutsNames: true)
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

    /// How much of "+N in your circle" a line has room for.
    private enum Rest {
        case full, short, none
    }

    private func line(
        _ naming: (named: [SeriesMe.CirclePerson], rest: Int),
        rest: Rest,
        cutsNames: Bool = false
    ) -> some View {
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
                    CircleNamedPerson(person: person, stateOpacity: variant == .card ? 0.7 : 0.8, wraps: false, cutsName: cutsNames)
                }
            }
            .layoutPriority(1)

            if naming.rest > 0, rest != .none {
                if variant == .card {
                    Spacer(minLength: Spacing.s8)
                    restView(naming.rest, short: rest == .short)
                } else {
                    restView(naming.rest, short: rest == .short)
                        .padding(.vertical, -CircleLinePill.overhang)
                }
            }
        }
    }

    @ViewBuilder
    private func restView(_ rest: Int, short: Bool = false) -> some View {
        let label = short ? "+\(rest)" : "+\(rest) in your circle"
        if variant == .card {
            HStack(spacing: Spacing.s4) {
                Text(verbatim: label)
                    .kitFont(.meta, weight: .medium)
                    .lineLimit(1)
                GlyphIcon(systemName: "chevron.right", size: 11, textStyle: .footnote, weight: .semibold)
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white.opacity(0.75))
            .fixedSize()
            .recordsSnapshotFrame("series-circle-rest")
        } else {
            Text(verbatim: label)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white.opacity(0.8))
                .padding(.horizontal, Spacing.s12)
                .padding(.vertical, Spacing.s4)
                .frame(minHeight: CircleLinePill.height)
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
    /// Only `CircleRow`'s last resort may cut the name.
    var cutsName = true

    var body: some View {
        HStack(spacing: 7) {
            if let level = person.level, level != .unknown {
                TasteLevelMeter(level: level, compact: true)
            }
            Text(person.username)
                .kitFont(.meta, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(wraps ? nil : 1)
                .fixedSize(horizontal: !wraps && !cutsName, vertical: false)
                .recordsSnapshotFrame("series-circle-name")
            Text(person.lineState)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(stateOpacity))
                .lineLimit(wraps ? nil : 1)
                .fixedSize(horizontal: !wraps, vertical: wraps)
        }
    }
}

/// Your circle's line under the progress line, its box decided before the
/// member's answer by `CircleRowHint` (the web's `circle-line` slot) and
/// kept for the visit: when this series' last answer here had the row, its
/// exact box with a flat ghost of it from the first frame; else nothing,
/// and the row fades in when it comes. The Seen-before card hosts the row
/// instead while it shows (`inCard`).
struct CircleLineSlot: View {
    let seriesID: Int
    let me: SeriesMe?
    let inCard: Bool
    let topPadding: CGFloat
    let onOpenCircle: (() -> Void)?

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Decided on the first frame: what the page reads never resizes it.
    @State private var decided: CircleRowHint.Reserve?

    var body: some View {
        let signedIn = model.phase == .signedIn
        let reserve = decided ?? Self.reserve(model: model, seriesID: seriesID, me: me, typeSize: typeSize)
        let row: SeriesMe? = if signedIn, let me, !me.knownCircle.isEmpty, onOpenCircle != nil { me } else { nil }
        let reservedRow: CircleRowHint.Row? = if case let .row(shape) = reserve, !inCard { shape } else { nil }
        Group {
            if !inCard, let row, let onOpenCircle {
                CircleRow(me: row, variant: .line, onOpenCircle: onOpenCircle)
                    .transition(.opacity)
            } else if let reservedRow {
                // Kept, unseen and still, once the answer has no row: the box holds.
                CircleLineGhost(row: reservedRow, maxNamed: kitWide ? 2 : 1, showing: me == nil)
            }
        }
        .recordsSnapshotFrame("hero-circle")
        .padding(.top, (row != nil && !inCard) || reservedRow != nil ? topPadding : 0)
        .animation(reduceMotion ? nil : .easeOut(duration: 0.24), value: row != nil && !inCard)
        .onAppear {
            if decided == nil { decided = reserve }
        }
    }

    /// The box before the answer: only while the member's answer is still to
    /// come, and not at the accessibility sizes, where the row wraps.
    static func reserve(model: AppModel, seriesID: Int, me: SeriesMe?, typeSize: DynamicTypeSize) -> CircleRowHint.Reserve {
        guard me == nil, !typeSize.isAccessibilitySize else { return .nothing }
        return model.circleRowReserve(seriesID: seriesID)
    }
}

/// The line's "+N in your circle" pill: 30 tall on the row's 20 pt text
/// line, reaching 5 into the hero's gaps above and below (the web's
/// `-mt-[5px]` on its 30 px row), so the row's box is its text line's and
/// the hero's step reads text to text with the pill or without it.
nonisolated enum CircleLinePill {
    static let height: CGFloat = 30
    static let overhang: CGFloat = (height - 20) / 2
}

/// `CircleRow`'s `.line` box still to come: the icon, a name and its state
/// per person it names, and the "+N in your circle" pill (30 tall, reaching
/// into the gaps as the row's) when it names fewer than it has.
struct CircleLineGhost: View {
    let row: CircleRowHint.Row
    let maxNamed: Int
    let showing: Bool

    var body: some View {
        let naming = row.naming(maxNamed: maxNamed)
        HStack(spacing: Spacing.s8 + Spacing.s2) {
            Ghost(shape: RoundedRectangle(cornerRadius: 4))
                .frame(width: 19, height: 12)
            HStack(spacing: 7) {
                ForEach(0..<naming.named, id: \.self) { _ in
                    GhostLine(.meta, width: .points(128))
                }
            }
            if naming.rest > 0 {
                Ghost(shape: Capsule())
                    .frame(width: 132, height: CircleLinePill.height)
                    .padding(.vertical, -CircleLinePill.overhang)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 20, alignment: .leading)
        .opacity(showing ? 1 : 0)
        .ghostPulse(showing)
        .accessibilityHidden(true)
    }
}
