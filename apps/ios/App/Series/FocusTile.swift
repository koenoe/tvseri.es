import Artwork
import Core
import SwiftUI

/// Next up (the web's `FocusTile`; Guide · Components, Focus tile): the
/// still, then 16 in, 8 apart: NEXT UP and its code in cyan after a 6 pt
/// dot, the title in `title3`, the overview in `bodySm` white/80 (two
/// lines, three when it stands tall), the date and length, and what's left
/// in the season in `meta` white/80. Standing tall beside two tiles (open
/// wide) its still takes the room the text leaves (the web's 2 × 2 `tall`
/// layout, `object-cover`).
struct FocusTile: View {
    let focus: Season.Focus
    /// The series' backdrop, for an episode without a still.
    var standIn = ""
    /// Open wide, beside two tiles: the still fills the tile's free height.
    var tall = false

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
        pose == .wide && !tall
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
            if !overview.isEmpty {
                Text(overview)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(tall ? 3 : 2)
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

    /// The tile's overview, else the Focus answer's own (older answers).
    private var overview: String {
        focus.episode.description.isEmpty ? focus.description : focus.episode.description
    }

    @ViewBuilder private var still: some View {
        let source = focus.episode.still.isEmpty ? standIn : focus.episode.still
        if tall {
            Color.black
                .frame(maxWidth: .infinity, minHeight: 0, maxHeight: .infinity)
                .overlay {
                    if source.isEmpty {
                        ArtPlaceholder(title: "", radius: 12)
                    } else {
                        Picture(source, .hero, slot: .card)
                    }
                }
                .overlay { StillFade() }
                .clipShape(UnevenRoundedRectangle(topLeadingRadius: 12, topTrailingRadius: 12))
        } else {
            let stillShape = isHorizontal
                ? UnevenRoundedRectangle(topLeadingRadius: 12, bottomLeadingRadius: 12)
                : UnevenRoundedRectangle(topLeadingRadius: 12, topTrailingRadius: 12)
            Picture(focus.episode.still, .still, standIn: standIn, slot: .card)
                .overlay { StillFade() }
                .clipShape(stillShape)
        }
    }
}
