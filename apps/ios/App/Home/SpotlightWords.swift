import Core
import SwiftUI

/// A slide's words (the web's `SlideBody`): the rank pill, the title art,
/// the meta line, the hook, anchored to the Spotlight's foot, at the web's
/// gaps for the pose (`SpotlightGeometry`): centred in portrait, on the left
/// open wide. Every line keeps its height whatever the slide brings (no
/// rank, no facts, no hook), so the block never moves between slides. The
/// title art's box follows the web's held logo: the pose's cap at the logo's
/// ratio, so the pill sits its gap above the art itself: the server's
/// `logoRatio`, else the decoded logo's, else 920:300 until it decodes (the
/// web's fallback); the written title in the same box when there is no logo
/// or it fails.
struct SpotlightWords: View {
    let tile: Home.Tile
    /// Open wide, the hook stops short of the dots beside it.
    var hookWidth: CGFloat?

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(AppModel.self) private var model: AppModel?
    /// The decoded logo's width / height, by its URL.
    @State private var ratio: (logo: String, value: CGFloat)?

    var body: some View {
        let alignment: HorizontalAlignment = pose.spotlightCentred ? .center : .leading
        let line: Alignment = pose.spotlightCentred ? .center : .leading
        VStack(alignment: alignment, spacing: 0) {
            ZStack(alignment: line) {
                RankPill(text: " ").hidden()
                if !tile.label.isEmpty {
                    RankPill(text: tile.label)
                }
            }
            .padding(.bottom, pose.spotlightRankGap)
            TitleArt(logo: tile.logo, title: tile.title, variant: .hero, box: logoBox, lines: pose == .wide ? 2 : 1, centred: pose.spotlightCentred, lineHeight: pose == .wide ? 70 : nil) { size in
                guard size.height > 0 else { return }
                ratio = (tile.logo, size.width / size.height)
            }
            .padding(.bottom, pose.spotlightTitleGap(logo: !tile.logo.isEmpty))
            ZStack(alignment: line) {
                Text(verbatim: " ").kitFont(.meta).hidden()
                MetaRow(items: tile.metaItems, spacing: pose.spotlightMetaItemGap, alignment: line)
            }
            .padding(.bottom, pose.spotlightMetaGap)
            ZStack(alignment: line) {
                Text(verbatim: " ").kitFont(.body).hidden()
                let cachedMe = model.map { $0.homeViewer.resolvedHomeMe(model: $0) } ?? nil
                let pendingPersonal = model?.phase == .signedIn
                    && model?.homeViewer.loadedOnce == false
                    && cachedMe == nil
                    && model?.homeViewer.spotlightLines[String(tile.id)] == nil
                if pendingPersonal {
                    Ghost(shape: Capsule())
                        .frame(width: min(hookWidth ?? 240, 240), height: 16)
                        .ghostPulse()
                        .frame(maxWidth: hookWidth, alignment: line)
                } else {
                    Text(verbatim: model?.homeViewer.spotlightLines[String(tile.id)] ?? tile.line)
                        .kitFont(.body)
                        .foregroundStyle(.white.opacity(0.8))
                        .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                        .frame(maxWidth: hookWidth, alignment: line)
                }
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
}
