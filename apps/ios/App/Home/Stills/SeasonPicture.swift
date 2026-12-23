import Artwork
import Core
import SwiftUI

/// The season picture (the board's 400 × 225 `k-backdrop`, the web's
/// `SeasonPicture`): the series' backdrop under a fade from the foot (black
/// 75% to clear at 60%), the season's poster 56 wide (r6) 16 in from the
/// foot and side, and 88 in, 4 apart, the series' title in title3 over its
/// meta. It opens the series.
struct SeasonPicture: View {
    let stills: Home.Stills

    @Environment(\.pose) private var pose

    var body: some View {
        let show = stills.show
        let route = SeriesRoute(
            id: show.id,
            source: StillsCard.source,
            color: show.color,
            season: stills.season.number,
            hasAired: show.inferredHasAired()
        )
        NavigationLink(value: route) {
            Picture(show.backdrop, .hero, slot: .card)
                .background(.white.opacity(0.06))
                .overlay {
                    LinearGradient(
                        stops: [.init(color: .black.opacity(0.75), location: 0), .init(color: .black.opacity(0), location: 0.6)],
                        startPoint: .bottom,
                        endPoint: .top
                    )
                }
                .overlay {
                    GeometryReader { proxy in
                        foot(in: proxy.size.width)
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                    }
                }
                .clipShape(.rect(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(.white.opacity(0.1), lineWidth: 1))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(Text(verbatim: show.title))
    }

    private func foot(in width: CGFloat) -> some View {
        let hasPoster = !stills.season.poster.isEmpty
        return HStack(alignment: .bottom, spacing: Self.gap) {
            if hasPoster {
                Picture(stills.season.poster, .poster, radius: 6)
                    .frame(width: Self.poster)
            }
            VStack(alignment: .leading, spacing: Spacing.s4) {
                TitleArt(
                    logo: stills.show.logo,
                    title: stills.show.title,
                    variant: .card,
                    box: Self.logoBox(in: width, wide: pose == .wide, hasPoster: hasPoster),
                    lines: 1
                )
                MetaRow(items: stills.show.metaItems)
            }
        }
        .padding(Self.inset(wide: pose == .wide))
    }

    private static let poster: CGFloat = 56
    private static let gap = Spacing.s16

    static func inset(wide: Bool) -> CGFloat { wide ? Spacing.s20 : Spacing.s16 }

    /// Where the logo starts: past the poster, when the season has one.
    static func logoLeading(wide: Bool, hasPoster: Bool) -> CGFloat {
        inset(wide: wide) + (hasPoster ? poster + gap : 0)
    }

    /// The logo's box (180 × 44, 220 × 52 open wide), no wider than the
    /// picture leaves it: a wide logo keeps the margin on the right too.
    static func logoBox(in width: CGFloat, wide: Bool, hasPoster: Bool) -> CGSize {
        let box = wide ? CGSize(width: 220, height: 52) : CGSize(width: 180, height: 44)
        let room = width - logoLeading(wide: wide, hasPoster: hasPoster) - inset(wide: wide)
        return CGSize(width: max(0, min(box.width, room)), height: box.height)
    }
}
