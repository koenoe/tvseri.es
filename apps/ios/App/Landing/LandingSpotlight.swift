import Artwork
import Core
import SwiftUI

/// The hero's pick (the web's `Spotlight`, the title art's Feature
/// variant), full width under the hero's words in every pose: the backdrop
/// cropped from 30% down at 62% brightness and 80% saturation, the foot
/// shade (and open wide the side shade) in the art-shade colour, then the
/// kicker, the series' title art, open wide its facts, the reason and the
/// mark pair. 300 tall closed and held tall, 440 open wide. The tile opens
/// the series.
struct LandingSpotlight: View {
    let spotlight: Landing.Spotlight

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let route = SeriesRoute(id: spotlight.id, source: "landing-spotlight")
        ZStack(alignment: .bottomLeading) {
            NavigationLink(value: route) {
                // The web crops from 30% down; of the nine alignments the centre is nearest.
                Picture(spotlight.backdrop, .hero, slot: .card)
                    .colorMultiply(Color(white: 0.62))
                    .saturation(0.8)
                    .overlay { TitleArtShade(layers: wide ? [.side, .foot(wide: true)] : [.foot(wide: false)]) }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .seriesZoomSource(route)
            .accessibilityLabel(Text(verbatim: spotlight.title))
            .accessibilityValue(Text(verbatim: spotlight.reason))
            // Two groups 16 apart (the foot's `gap-4`): the kicker over the
            // logo, then the facts, the reason and the mark pair.
            VStack(alignment: .leading, spacing: Spacing.s16) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: spotlight.kicker.uppercased())
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))
                    TitleArt(
                        logo: spotlight.logo,
                        title: spotlight.title,
                        variant: .feature,
                        box: wide ? CGSize(width: 260, height: 64) : CGSize(width: 200, height: 48)
                    )
                    .padding(.top, wide ? Spacing.s16 : Spacing.s8)
                }
                VStack(alignment: .leading, spacing: 0) {
                    if wide, !spotlight.meta.isEmpty {
                        MetaRow(items: spotlight.meta.map { MetaItem(text: $0.text, glyph: $0.icon.glyph) })
                    }
                    if !spotlight.reason.isEmpty {
                        Text(verbatim: spotlight.reason)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.8))
                            .lineLimit(3)
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: 520, alignment: .leading)
                            .padding(.top, wide ? Spacing.s12 : 0)
                    }
                    LandingMarkPair(id: spotlight.id, title: spotlight.title, seasons: spotlight.seasons)
                        .padding(.top, wide ? Spacing.s24 : Spacing.s16)
                }
            }
            .padding(wide ? Spacing.s32 : Spacing.s20)
            .accessibilityElement(children: .contain)
        }
        .frame(maxWidth: .infinity)
        .frame(height: wide ? 440 : 300)
        .background(Color(.sRGB, red: 0x1B / 255, green: 0x21 / 255, blue: 0x22 / 255))
        .clipShape(.rect(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(.white.opacity(0.1), lineWidth: 1))
    }
}
