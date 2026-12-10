import Artwork
import Core
import SwiftUI

/// The hero's pick (the web's `Spotlight`, the title art's Feature
/// variant): the backdrop dimmed under the card shade, the kicker, the
/// series' title art and the one-line reason, 300 tall at phone width and
/// 440 open wide. The whole tile opens the series.
struct LandingSpotlight: View {
    let spotlight: Landing.Spotlight

    @Environment(\.pose) private var pose

    var body: some View {
        let route = SeriesRoute(id: spotlight.id, source: "landing-spotlight")
        let height: CGFloat = pose == .wide ? 440 : 300
        NavigationLink(value: route) {
            ZStack(alignment: .bottomLeading) {
                Picture(spotlight.backdrop, .hero, slot: .card)
                    .brightness(-0.38)
                    .saturation(0.8)
                    .overlay {
                        LinearGradient(
                            stops: [.init(color: .black.opacity(0.72), location: 0), .init(color: .black.opacity(0), location: 0.7)],
                            startPoint: .bottom,
                            endPoint: .top
                        )
                    }
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Text(verbatim: spotlight.kicker.uppercased())
                        .kitFont(.overline)
                        .foregroundStyle(.white.opacity(0.6))
                    TitleArt(logo: spotlight.logo, title: spotlight.title, variant: .card, box: CGSize(width: 240, height: 64))
                    if pose == .wide, !spotlight.meta.isEmpty {
                        MetaRow(items: spotlight.meta.map { MetaItem(text: $0.text, glyph: $0.icon.glyph) })
                    }
                    if !spotlight.reason.isEmpty {
                        Text(verbatim: spotlight.reason)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.8))
                            .lineLimit(3)
                            .multilineTextAlignment(.leading)
                    }
                }
                .padding(Spacing.s20)
            }
            .frame(maxWidth: .infinity)
            .frame(height: height)
            .background(Color(.sRGB, red: 0x1B / 255, green: 0x21 / 255, blue: 0x22 / 255))
            .clipShape(.rect(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(.white.opacity(0.1), lineWidth: 1))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(Text(verbatim: spotlight.title))
        .accessibilityValue(Text(verbatim: spotlight.reason))
    }
}
