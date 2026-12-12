import Artwork
import Core
import SwiftUI

/// Web `BiggestNight` (`night/BiggestNight.tsx`): `ProfileLaneCard` with
/// `h: 230` backdrop card (`TitleArt`, `BadgePill(.code)`, `nightLine`, and meta)
/// plus `kitWide` `alsoBigText` and `bingeText` callout lines.
struct ProfileStatsBiggestNightSection: View {
    let night: ProfileStats.BiggestNight

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let route = SeriesRoute(id: night.seriesId, source: "profile-stats-night", color: night.backdropColor)
        let shape = RoundedRectangle(cornerRadius: 12)

        ProfileLaneCard(title: "Biggest night", dotColor: .white) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                NavigationLink(value: route) {
                    ZStack(alignment: .bottomLeading) {
                        ProfileFullBleedBackdrop(
                            url: night.backdrop,
                            inkColor: night.backdropColor
                        )
                        .frame(height: 230)
                        .frame(maxWidth: .infinity)

                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            TitleArt(
                                logo: night.logo,
                                title: night.title,
                                variant: .card,
                                box: CGSize(width: kitWide ? 200 : 170, height: kitWide ? 48 : 40),
                                lines: 2
                            )

                            if !night.range.isEmpty {
                                BadgePill(text: night.range, variant: .code(minWidth: 54, height: 22))
                            }

                            // `BiggestNight`: `font-semibold text-body`.
                            Text(night.nightLine)
                                .kitFont(.body, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(2)

                            FlowLayout(spacing: Spacing.s12, lineSpacing: Spacing.s4) {
                                MetaItem(text: night.dateText, glyph: .calendar13)
                                MetaItem(text: night.countText, glyph: .eye13)
                                MetaItem(text: night.runtimeText, glyph: .clock13)
                            }
                        }
                        .padding(Spacing.s16)
                    }
                    .frame(height: 230)
                    .background(Color(.groundDeep))
                    .clipShape(shape)
                    .overlay { shape.strokeBorder(.white.opacity(0.1), lineWidth: 1) }
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)

                if kitWide {
                    if let alsoBig = night.alsoBigText, !alsoBig.isEmpty {
                        MetaItem(text: alsoBig, glyph: .star13)
                    }
                    if let binge = night.bingeText, !binge.isEmpty {
                        MetaItem(text: binge, glyph: .binge13)
                    }
                }
            }
        }
    }
}
