import Core
import SwiftUI

/// A slide's words (Home · closed, tall, open wide, "Top of Home"): the
/// rank pill, the title art, the meta line, the hook, 12 apart, the block
/// anchored to the Spotlight's foot. Every line keeps its height whatever
/// the slide brings (no rank, no facts, no hook), so the block never moves
/// between slides. The title art's box follows the web's held logo: the
/// pose's cap at the logo's ratio, so the pill sits 12 above the art itself:
/// the server's `logoRatio`, else the decoded logo's, else 920:300 until it
/// decodes (the web's fallback); the written title in the same box when
/// there is no logo or it fails.
struct SpotlightWords: View {
    let tile: Home.Tile
    /// Open, the hook stops short of the dots beside it.
    var hookWidth: CGFloat?

    @Environment(\.pose) private var pose
    /// The decoded logo's width / height, by its URL.
    @State private var ratio: (logo: String, value: CGFloat)?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            ZStack(alignment: .leading) {
                RankPill(text: " ").hidden()
                if !tile.label.isEmpty {
                    RankPill(text: tile.label)
                }
            }
            TitleArt(logo: tile.logo, title: tile.title, variant: .hero, box: logoBox, lines: pose == .wide ? 2 : 1) { size in
                guard size.height > 0 else { return }
                ratio = (tile.logo, size.width / size.height)
            }
            ZStack(alignment: .leading) {
                Text(verbatim: " ").kitFont(.meta).hidden()
                MetaRow(items: facts)
            }
            ZStack(alignment: .leading) {
                Text(verbatim: " ").kitFont(.body).hidden()
                Text(verbatim: tile.line)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
                    .frame(maxWidth: hookWidth, alignment: .leading)
            }
        }
    }

    /// `LOGO_HELD`: min(cap width, cap height × ratio) wide, at the ratio.
    private var logoBox: CGSize {
        let cap = pose.spotlightLogo
        let served = tile.logoRatio.flatMap { $0 > 0 ? CGFloat($0) : nil }
        let decoded = ratio.flatMap { $0.logo == tile.logo ? $0.value : nil }
        let value = tile.logo.isEmpty ? Self.intrinsicRatio : served ?? decoded ?? Self.intrinsicRatio
        let width = min(cap.width, cap.height * value)
        return CGSize(width: width, height: width / value)
    }

    /// The web's `INTRINSIC_RATIO`: a w500 logo's box before its ratio is known.
    private static let intrinsicRatio: CGFloat = 920 / 300

    /// Year, seasons, genre with the web's icons (`SlideBody`).
    private var facts: [MetaItem] {
        let glyphs: [Glyph] = [.calendar13, .season13, .tag13]
        return zip(tile.facts.prefix(3), glyphs).map { MetaItem(text: $0, glyph: $1) }
    }
}
