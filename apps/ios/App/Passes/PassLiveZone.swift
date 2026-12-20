import Artwork
import Core
import SwiftUI

/// A live pass's face, all of it and only here: one picture tile 8 from the
/// pass's edges, straight under its head, 16:9 and never over 220 high
/// unless larger type needs it (`PassTileShape`). The series' backdrop under
/// the title art's shades, its logo or title, the code with the episode's
/// title, when, and the week. VoiceOver alone hears "Last watched" and
/// "Your week". Nothing outside it knows its height.
struct PassLiveZone: View {
    let lastWatched: PassLastWatched?
    let week: PassWeek?
    let now: Date

    @Environment(\.redactionReasons) private var redaction
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.passFaceWaits) private var faceWaits
    @State private var width: CGFloat = 0

    private static let radius: CGFloat = 14

    /// The pass's width, not the screen's: 500 with the 8 at both sides
    private var wide: Bool { width >= 500 - 2 * Spacing.s8 }
    private var inset: CGFloat { wide ? Spacing.s20 : Spacing.s16 }
    /// Larger type has the week on a line of its own
    private var isStacked: Bool { wide ? typeSize.isAccessibilitySize : typeSize > .large }

    /// Only where the tile alone is the height: without a picture, or at
    /// larger type, the words may be, so they're there from the start
    private var waits: Bool { faceWaits && lastWatched != nil && typeSize <= .large }

    var body: some View {
        PassTileShape(isPicture: lastWatched != nil) {
            if waits {
                Color.clear
            } else {
                words
                    .padding(inset)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                    .background { art }
            }
        }
        // The shared title art takes its sizes from the screen; here the
        // pass's own width decides, as on the web
        .environment(\.kitWide, wide)
        .clipShape(.rect(cornerRadius: Self.radius))
        .overlay { RoundedRectangle(cornerRadius: Self.radius).strokeBorder(.white.opacity(redaction.isGhost ? 0 : 0.1), lineWidth: 1) }
        // A group: what it holds is ordered within it, after the pass's name
        .accessibilityElement(children: .contain)
        .recordsSnapshotFrame("pass-face")
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        // Out of the zones' own room: 8 from the pass's edges, none to its head
        .padding(.horizontal, -Spacing.s8)
        .padding(.top, -Spacing.s8)
        .padding(.bottom, -Spacing.s8)
    }

    // MARK: The picture

    @ViewBuilder
    private var art: some View {
        if let backdrop = lastWatched?.backdrop, !backdrop.isEmpty, !redaction.isGhost {
            GeometryReader { proxy in
                // Decoded at the tile's size, off the main thread; until it's
                // here the ground stands, and nothing waits for it
                Picture(backdrop, .hero, slot: proxy.size.width > DecodeSlot.still.points.width ? .card : .still, focus: .titleArt)
                    .frame(width: proxy.size.width, height: proxy.size.height)
                    .background(.white.opacity(0.06))
                    .overlay { TitleArtShade(layers: shades) }
            }
            .accessibilityHidden(true)
        } else {
            Color.white.opacity(0.06)
        }
    }

    /// The Card's foot as it is for phones, at every width; a title written
    /// out, or larger type, reaches higher and has a second one
    private var shades: [TitleArtShade.Layer] {
        let foot = TitleArtShade.Layer.foot(wide: false)
        if isStacked { return [.words(toTheTop: true), foot] }
        guard (lastWatched?.logo ?? "").isEmpty else { return [foot] }
        return [wide ? .side : .words(toTheTop: false), foot]
    }

    // MARK: The words

    @ViewBuilder
    private var words: some View {
        if lastWatched == nil, week?.marks.isEmpty ?? true {
            // Nothing has come yet: its label says so, no row of empty days
            when
        } else if isStacked {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                VStack(alignment: .leading, spacing: 0) {
                    title
                    episode
                    when.padding(.top, Spacing.s4)
                }
                days(tallest: 40, height: 58)
            }
        } else if wide {
            HStack(alignment: .bottom, spacing: Spacing.s20) {
                VStack(alignment: .leading, spacing: 0) {
                    title
                    episode
                    when.padding(.top, Spacing.s4)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                days(tallest: 40, height: 58)
            }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                title
                episode
                // 26 from the episode to the time, the week's press area
                // reaching up into it
                HStack(alignment: .bottom, spacing: Spacing.s8) {
                    when.frame(maxWidth: .infinity, alignment: .leading)
                    days(tallest: 18, height: 44)
                }
                // On the foot without a week too (a paused Plex)
                .frame(minHeight: 44, alignment: .bottom)
                .padding(.top, 26 - (44 - 16))
            }
        }
    }

    @ViewBuilder
    private var title: some View {
        if let last = lastWatched {
            let logo = last.logo ?? ""
            let isWritten = logo.isEmpty || typeSize.isAccessibilitySize
            let room = max(180, width - 2 * inset - (wide && !isStacked ? Spacing.s20 + PassWeekRow.width : 0))
            TitleArt(
                logo: logo,
                title: last.title,
                variant: .card,
                box: isWritten
                    ? CGSize(width: room, height: 2 * KitFont.title2.lineBox(wide: wide, typeSize: typeSize))
                    : wide ? CGSize(width: 220, height: 56) : CGSize(width: 180, height: 44)
            )
            .recordsSnapshotFrame("pass-face-title")
            .padding(.bottom, Spacing.s12)
            // Heard with the time
            .accessibilityHidden(true)
        }
    }

    @ViewBuilder
    private var episode: some View {
        if let last = lastWatched {
            PassEpisodeLine(code: last.code, name: last.episodeTitle)
                .recordsSnapshotFrame("pass-face-episode")
                .accessibilityHidden(true)
        }
    }

    @ViewBuilder
    private var when: some View {
        if lastWatched == nil, let week {
            // No series to say what the days are
            Text(verbatim: week.label)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.8))
                .accessibilityHidden(true)
        } else if let last = lastWatched {
            let line = last.at.line(now: now)
            Text(verbatim: line)
                .kitFont(.meta, lineHeight: wide || isStacked ? 20 : 16)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(1)
                // Beside the week on the closed Duo "Yesterday, 22:17" is a
                // few points too long: smaller, never cut
                .minimumScaleFactor(0.8)
                .recordsSnapshotFrame("pass-face-when")
                .accessibilityLabel(Text(verbatim: [last.heading, last.title, last.code, last.episodeTitle, line].compactMap(\.self).joined(separator: ", ")))
                // Before the week beside it, whose days reach higher
                .accessibilitySortPriority(1)
        }
    }

    @ViewBuilder
    private func days(tallest: Double, height: CGFloat) -> some View {
        if let week {
            PassWeekRow(week: week, now: now, tallest: tallest, height: height)
                .recordsSnapshotFrame("pass-face-week")
        }
    }
}

/// 16:9 of the width it's given, at most 220, and as tall as its words
/// where they need more; with nothing watched yet, the week's height. A
/// layout, so a pass has its height in its first frame.
private struct PassTileShape: Layout {
    let isPicture: Bool

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache _: inout ()) -> CGSize {
        let width = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? 320
        let words = subviews.first?.sizeThatFits(ProposedViewSize(width: width, height: 0)).height ?? 0
        return CGSize(width: width, height: max(words, isPicture ? min(220, (width * 9 / 16).rounded()) : 0))
    }

    func placeSubviews(in bounds: CGRect, proposal _: ProposedViewSize, subviews: Subviews, cache _: inout ()) {
        subviews.first?.place(at: bounds.origin, proposal: ProposedViewSize(bounds.size))
    }
}

extension Alignment {
    /// Title art's crop from 30% down (`object-[center_30%]`): faces sit high
    static let titleArt = Alignment(horizontal: .center, vertical: VerticalAlignment(ThirtyDown.self))

    private enum ThirtyDown: AlignmentID {
        static func defaultValue(in context: ViewDimensions) -> CGFloat { context.height * 0.3 }
    }
}
