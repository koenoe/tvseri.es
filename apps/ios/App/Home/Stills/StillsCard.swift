import Core
import SwiftUI

/// One season in stills (the web's `SeasonInStills`): a black/22 card (r16), 24 in. Open wide the
/// board's: the label over the headline ("The Bear, season 2 in stills" in
/// title1 as the web's `STILLS_HEADLINE`, " · 10 episodes, June 2023" in
/// white/60, its weight too) with "Open …" on
/// its foot line, 16 apart; 24 below, the season picture (400 × 225) and,
/// 16 beside it, the stills sharing its height. Closed and held tall the
/// web's phone card: the facts on their own line, the picture full width,
/// the stills 8 under it, "Open …" 24 under them.
struct StillsCard: View {
    let label: String
    let stills: Home.Stills

    @Environment(\.kitWide) private var isWide
    @Environment(\.leadingPane) private var leadingPane

    static let source = "stills"
    private static let picture = CGSize(width: 400, height: 225)

    var body: some View {
        let wideLeading = leadingPane.map { min(Self.picture.width, max(280, $0 - Spacing.cardPadLarge)) } ?? Self.picture.width
        Group {
            if isWide {
                VStack(alignment: .leading, spacing: Spacing.s24) {
                    HStack(alignment: .bottom, spacing: Spacing.s16) {
                        heading(stacked: false)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        open
                    }
                    HStack(alignment: .top, spacing: Spacing.foldGap) {
                        SeasonPicture(stills: stills)
                            .frame(width: wideLeading, height: Self.picture.height)
                        StillsGrid(stills: stills.stills, show: stills.show, seasonNumber: stills.season.number, height: Self.picture.height)
                    }
                }
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    heading(stacked: true)
                    SeasonPicture(stills: stills)
                        .aspectRatio(16 / 9, contentMode: .fit)
                        .padding(.top, Spacing.s24)
                    StillsGrid(stills: stills.stills, show: stills.show, seasonNumber: stills.season.number, height: nil)
                        .padding(.top, Spacing.s8)
                    open
                        .padding(.top, Spacing.s24)
                }
            }
        }
        .padding(Spacing.cardPadLarge)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.black.opacity(0.22), in: .rect(cornerRadius: 16))
        .padding(.horizontal, Spacing.page)
    }

    /// "Open The Bear" (the web's `<ButtonLink>`): outlined, 44 pt.
    private var open: some View {
        let show = stills.show
        let route = SeriesRoute(id: show.id, source: Self.source, color: show.color, hasAired: show.inferredHasAired())
        return NavigationLink(value: route) {
            CapsuleLabel(verbatim: stills.open, glyph: .arrowRight16)
        }
        .buttonStyle(.borderedCapsule(.md))
        .seriesZoomSource(route)
    }

    /// The label, then the headline; closed and held tall the facts take
    /// their own line (the web's `max-md:block`).
    @ViewBuilder private func heading(stacked: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            // The web's `MomentLabel`, the card's only heading.
            IconLine(.variantFilmStrip14, size: Glyph.variantFilmStrip14.pointSize, font: .overline) {
                Text(verbatim: label)
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .lineLimit(1)
            }
            .foregroundStyle(.white.opacity(0.6))
            if stacked {
                Text(verbatim: stills.title)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
                if !stills.facts.isEmpty {
                    Text(verbatim: stills.facts)
                        .kitFont(.title1)
                        .foregroundStyle(.white.opacity(0.6))
                }
            } else if stills.facts.isEmpty {
                Text(verbatim: stills.title)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
            } else {
                let facts = Text(verbatim: " · \(stills.facts)")
                    .foregroundStyle(.white.opacity(0.6))
                Text("\(Text(verbatim: stills.title))\(facts)")
                    .kitFont(.title1)
                    .foregroundStyle(.white)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}
