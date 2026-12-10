import Artwork
import Core
import SwiftUI

/// From the archive (Home · every other section, "9 · Feature · From the
/// archive"; the web's `FromTheArchive`): one link, the series' backdrop
/// filling a groundDeep card (r16, 340 tall), a fade rising from the foot,
/// the label 24 in and 20 down, and at the foot, 24 in, a 600 pt column 8
/// apart: the title in title1, the line in body white/80, the series' meta
/// and why it's here. Closed and held tall the card grows past 340 when the
/// words need it, as the web's phone banner does.
struct ArchiveCard: View {
    let label: String
    let archive: Home.Feature.Archive

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let show = archive.show
        let route = SeriesRoute(id: show.id, source: Self.source, color: show.color, hasAired: show.inferredHasAired())
        NavigationLink(value: route) {
            words
                .frame(maxWidth: .infinity, minHeight: Self.height, maxHeight: (pose == .wide && !typeSize.isAccessibilitySize) ? Self.height : nil, alignment: .bottomLeading)
                .background { picture }
                .overlay(alignment: .topLeading) {
                    FeatureLabel(title: label, glyph: Home.Feature.Kind.archive.labelGlyph)
                        .padding(.leading, Spacing.s24)
                        .padding(.top, Spacing.s20)
                }
                .clipShape(.rect(cornerRadius: 16))
                .contentShape(.rect(cornerRadius: 16))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(Text(verbatim: "\(label): \(show.title)"))
        .padding(.horizontal, Spacing.page)
    }

    static let source = "feature-archive"
    private static let height: CGFloat = 340

    private var words: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(verbatim: archive.show.title)
                .kitFont(.title1)
                .foregroundStyle(.white)
            Text(verbatim: archive.line)
                .kitFont(.body)
                .foregroundStyle(.white.opacity(0.8))
            MetaRow(items: archive.show.metaItems)
            // The why line: body-sm white/80 with a 14 pt icon, wrapping (`FromTheArchive`).
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: .trending13, size: 14, textStyle: .subheadline)
                    .accessibilityHidden(true)
                Text(verbatim: archive.why)
                    .kitFont(.bodySm)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .foregroundStyle(.white.opacity(0.8))
        }
        .frame(maxWidth: 600, alignment: .leading)
        .padding(Spacing.s24)
        // Clear of the label on top when the words run up the card.
        .padding(.top, Spacing.s40)
    }

    /// The board's fade: groundDeep at 8% up, 60% at 45%, clear by 75%.
    private var picture: some View {
        let deep = Color(.groundDeep)
        return ZStack {
            deep
            Picture(archive.show.backdrop, .hero, slot: .card)
            LinearGradient(
                stops: [
                    .init(color: deep, location: 0.12),
                    .init(color: deep.opacity(0.75), location: 0.55),
                    .init(color: deep.opacity(0), location: 0.82),
                ],
                startPoint: .bottom,
                endPoint: .top
            )
        }
    }
}
