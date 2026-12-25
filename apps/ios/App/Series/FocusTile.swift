import Artwork
import Core
import SwiftUI

/// Next up (the web's `FocusTile`; Guide · Components, Focus tile): the
/// still, then 16 in, 8 apart: NEXT UP and its code in cyan after a 6 pt
/// dot, the title in `title3`, two lines of overview in `bodySm` white/80,
/// the date and length, and what's left in the season in `meta` white/80.
/// Across a row open wide the still takes one display, the text the other.
struct FocusTile: View {
    let focus: Season.Focus
    /// The series' backdrop, for an episode without a still.
    var standIn = ""
    /// It has the row to itself.
    var takesRow = false

    @Environment(\.pose) private var pose

    var body: some View {
        Group {
            if isHorizontal {
                FoldPanes(stackSpacing: 0) {
                    still
                        .stillAnchor()
                } trailing: {
                    details
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    still
                        .stillAnchor()
                    details
                }
            }
        }
        .tileSurface(number: focus.episode.episodeNumber)
        .accessibilityElement(children: .combine)
    }

    private var isHorizontal: Bool {
        pose == .wide && takesRow
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: Spacing.iconGap) {
                Circle().fill(Color.cyan).frame(width: 6, height: 6)
                Text(verbatim: "Next up · \(focus.episode.code)")
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .foregroundStyle(.ghostless(.cyan))
            }
            // `FocusTile`'s title: `text-title-2`.
            Text(focus.episode.title)
                .kitFont(.title2)
                .foregroundStyle(.white)
                .lineLimit(1)
            if !focus.episode.description.isEmpty {
                Text(focus.episode.description)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(2)
                    // Placed at its measured height, the stack cut it to one line.
                    .fixedSize(horizontal: false, vertical: true)
            }
            EpisodeMeta(date: focus.episode.airDateText, runtime: focus.episode.runtime)
            if !focus.left.isEmpty {
                Text(focus.left)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.8))
            }
        }
        .multilineTextAlignment(.leading)
        .padding(isHorizontal ? Spacing.cardPadLarge : Spacing.cardPad)
    }

    private var still: some View {
        let stillShape = isHorizontal
            ? UnevenRoundedRectangle(topLeadingRadius: 12, bottomLeadingRadius: 12)
            : UnevenRoundedRectangle(topLeadingRadius: 12, topTrailingRadius: 12)
        return Picture(focus.episode.still, .still, standIn: standIn, slot: .card)
            .overlay { StillFade() }
            .clipShape(stillShape)
    }
}
