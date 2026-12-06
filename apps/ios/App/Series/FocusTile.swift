import Artwork
import Core
import SwiftUI

/// Next up, as the web's Focus tile: the still, NEXT UP and its code in
/// cyan, the title, two lines of overview, the date and length, and what is
/// left in the season. Only a member with a next episode has one; marking it
/// (the EyePill) comes with the marking slice.
struct FocusTile: View {
    let focus: Season.Focus

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Picture(focus.episode.still, .still, slot: .card)
                .clipShape(UnevenRoundedRectangle(topLeadingRadius: 12, topTrailingRadius: 12))
            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(spacing: Spacing.s6) {
                    Circle().fill(Color.cyan).frame(width: 6, height: 6)
                    Text(verbatim: "NEXT UP · \(focus.episode.code)")
                        .kitFont(.overline)
                        .foregroundStyle(Color.cyan)
                }
                Text(focus.episode.title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                if !focus.description.isEmpty {
                    Text(focus.description)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.8))
                        .lineLimit(2)
                }
                EpisodeMeta(date: focus.episode.airDateText, runtime: focus.episode.runtime)
                if !focus.left.isEmpty {
                    Text(focus.left)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.8))
                }
            }
            .multilineTextAlignment(.leading)
            .padding(Spacing.s16)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }
}
