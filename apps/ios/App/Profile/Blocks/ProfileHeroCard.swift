import Core
import SwiftUI

/// The Overview's big series card (the web's `UpNextCard`): what a member
/// watches now, and the pick of an empty Up next. The whole card opens the
/// series; `top` holds what lies over it with an action of its own.
struct ProfileHeroCard<Top: View>: View {
    let route: SeriesRoute
    let art: CardArt
    let title: String
    let logo: String
    let facts: [String]
    /// A second line of facts rather than cut-off words.
    var wrapsFacts = false
    let code: String
    let episodeTitle: String
    /// Beside the episode open wide, under it on a phone.
    var caption: Text?
    /// Over the card, with the card's size for its glass (`HeroCardSpace.top`).
    @ViewBuilder let top: (CGSize) -> Top

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)

        GeometryReader { cardProxy in
            let cardSize = cardProxy.size

            ZStack(alignment: .top) {
                NavigationLink(value: route) {
                    ZStack(alignment: .bottomLeading) {
                        CardBackdrop(art: art, size: cardSize)

                        VStack(alignment: .leading, spacing: kitWide ? Spacing.s24 : Spacing.s12) {
                            TitleArt(
                                logo: logo,
                                title: title,
                                variant: .hero,
                                box: CGSize(width: kitWide ? 280 : 220, height: kitWide ? 90 : 67),
                                lines: kitWide ? 3 : 2
                            )

                            if !facts.isEmpty { factsRow }

                            episodeBar(cardSize: cardSize)
                        }
                        .padding(kitWide ? Spacing.s32 + Spacing.s4 : Spacing.s16)
                    }
                    .coordinateSpace(.named(HeroCardSpace.bar))
                    .frame(width: cardSize.width, height: cardSize.height)
                    .background(Color(.groundDeep))
                    .clipShape(shape)
                    .overlay {
                        shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
                    }
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)

                HStack(spacing: Spacing.s8) { top(cardSize) }
                    .padding(kitWide ? Spacing.s16 : Spacing.s12)
            }
            .coordinateSpace(.named(HeroCardSpace.top))
        }
        .frame(maxWidth: .infinity)
        .frame(height: kitWide ? 420 : 360)
        .background {
            if kitWide {
                shape
                    .fill(Color(.groundDeep))
                    .shadow(color: .black.opacity(0.16), radius: 14, y: 6)
                    .allowsHitTesting(false)
            }
        }
    }

    @ViewBuilder
    private var factsRow: some View {
        let spacing = kitWide ? Spacing.s16 : Spacing.s12
        let row = ForEach(Array(facts.prefix(3).enumerated()), id: \.offset) { _, fact in
            MetaItem(text: fact, glyph: ProfileFactGlyph.hero(fact))
        }
        if wrapsFacts {
            FlowLayout(spacing: spacing, lineSpacing: Spacing.s4) { row }
        } else {
            HStack(spacing: spacing) { row }
        }
    }

    private func episodeBar(cardSize: CGSize) -> some View {
        Group {
            if kitWide, let caption {
                HStack(spacing: Spacing.s40) {
                    episode
                    Spacer(minLength: 0)
                    captionLine(caption)
                }
            } else {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    episode
                    if let caption { captionLine(caption) }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(kitWide ? Spacing.s24 : 14)
        .background {
            WebBackdropGlass(
                shape: RoundedRectangle(cornerRadius: 12),
                tintOpacity: WebGlass.barTintOpacity,
                art: art,
                cardSize: cardSize,
                coordinateSpace: HeroCardSpace.bar
            )
        }
    }

    private var episode: some View {
        HStack(spacing: kitWide ? Spacing.s12 : 10) {
            BadgePill(text: code, variant: .code())
            Text(episodeTitle.isEmpty ? title : episodeTitle)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .lineLimit(1)
            // Alone it holds the bar's whole width.
            if caption == nil { Spacer(minLength: 0) }
        }
    }

    private func captionLine(_ caption: Text) -> some View {
        caption
            .kitFont(.caption)
            .monospacedDigit()
            .foregroundStyle(.white.opacity(0.6))
    }
}

/// The spaces `ProfileHeroCard`'s frosted parts find their place on it by.
enum HeroCardSpace {
    static let bar = "tvseries.profile.heroBar"
    static let top = "tvseries.profile.heroTop"
}
