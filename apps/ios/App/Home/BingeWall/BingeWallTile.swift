import Artwork
import Core
import Foundation
import SwiftUI

/// A series on the wall: its picture under the site's title art (`card`) and
/// facts, as big as the time it takes.
struct BingeWallTile: View {
    let pick: Home.BingeWall.Pick
    let size: CGSize
    let isDrawn: Bool
    let hasPoster: Bool
    let words: BingeWallWordsMotion
    let losePoster: () -> Void
    let open: () -> Void

    @Environment(\.kitWide) private var isWide
    @Environment(\.redactionReasons) private var redaction
    @Environment(AppModel.self) private var model: AppModel?
    @ScaledMetric(relativeTo: .footnote) private var factsHeight: CGFloat = 20
    @ScaledMetric(relativeTo: .title3) private var titleLines: CGFloat = 1

    var body: some View {
        let show = pick.show
        let shape = RoundedRectangle(cornerRadius: BingeWallZoom.corner)
        Button(action: open) {
            Group {
                if redaction.isGhost { Color.white.opacity(0.05) } else { art }
            }
            .frame(width: size.width, height: size.height)
            .overlay(alignment: .bottomLeading) { foot.modifier(words) }
            .clipShape(shape)
            // The picture reaches past it.
            .contentShape(.rect)
            .overlay(shape.strokeBorder(.white.opacity(redaction.isGhost ? 0 : 0.1), lineWidth: 1))
        }
        .buttonStyle(TileButton())
        .seriesContextMenu(
            SeriesMenuTile(id: show.id, title: show.title, color: show.color, hasAired: show.inferredHasAired()),
            on: .bingeWall,
            in: shape
        )
        .accessibilityLabel(Text(verbatim: pick.label))
    }

    private var art: some View {
        let show = pick.show
        let ink = Color(cgColor: PictureInk.of(show.color))
        let picture = BingePicture.drawn(in: size, hasPoster: hasPoster)
        let frame = picture.frame(in: CGRect(origin: .zero, size: size))
        return ZStack(alignment: .topLeading) {
            ink
            BingePictureArt(show: show, picture: picture, size: frame.size, isDrawn: isDrawn) {
                if picture == .poster { losePoster() }
            }
            .offset(x: frame.minX, y: frame.minY)
        }
        .frame(width: size.width, height: size.height, alignment: .topLeading)
        // Over the tile, not the stack, which is as tall as the picture.
        .overlay { TitleArtShade(layers: [.foot(wide: isWide)], ink: ink) }
    }

    private var foot: some View {
        let room = max(0, size.width - inset * 2)
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            if pick.show.logo.isEmpty {
                writtenTitle(room)
            } else {
                HeldTitleArt(tile: pick.show, variant: .card, cap: logoCap(room))
            }
            // How long, then which part of it; its genre is the opened card's.
            MetaRow(items: Array(Self.facts(pick.show, isSaved: isOnWatchlist).prefix(2)), spacing: Spacing.s12)
                .minimumScaleFactor(0.5)
        }
        .frame(width: room, alignment: .leading)
        .padding(inset)
    }

    private var inset: CGFloat {
        if size.width < 110 { return Spacing.s8 }
        return isWide ? Spacing.s16 : Spacing.s12
    }

    /// The Card's logo box, no more than a small picture has over its facts.
    private func logoCap(_ room: CGFloat) -> CGSize {
        let cap = isWide ? CGSize(width: 220, height: 56) : CGSize(width: 180, height: 44)
        return CGSize(width: min(cap.width, room), height: min(cap.height, max(20, size.height - inset * 2 - factsHeight - Spacing.s8)))
    }

    /// A Card's written title, its type smaller only where its longest word
    /// would be cut in two, or the title itself where a low picture has one
    /// line for it: a wall's pictures get as small as the time they take.
    private func writtenTitle(_ room: CGFloat) -> some View {
        let title = pick.show.title
        let lines = size.height < 110 * titleLines ? 1 : 2
        let longest = title.components(separatedBy: " ").max { $0.count < $1.count } ?? title
        let whole = lines == 1 ? title : longest
        return ViewThatFits(in: .horizontal) {
            ForEach([TitleArt.Variant.card, .tile], id: \.self) { variant in
                let line = variant.token.spec(wide: isWide).lineHeight * titleLines
                TitleArt(logo: "", title: title, variant: variant, box: CGSize(width: room, height: line * CGFloat(lines)), lines: lines)
                    .modifier(HoldsWord(word: whole, token: variant.token))
            }
            Text(verbatim: title)
                .kitFont(.tileTitle)
                .foregroundStyle(.white)
                // One word shrinks before it's cut; more take a line each.
                .lineLimit(whole == title ? 1 : lines)
                .minimumScaleFactor(0.5)
                .shadow(color: .black.opacity(0.45), radius: 6, y: 2)
        }
    }

    /// Its facts as they read over a picture; on the member's watchlist the
    /// first one's clock is a bookmark.
    static func facts(_ show: Home.Tile, isSaved: Bool = false) -> [MetaItem] {
        show.metaItems.enumerated().map { index, item in
            MetaItem(text: item.text, glyph: isSaved && index == 0 ? .bookmark13 : item.glyph, color: .white.opacity(0.8))
        }
    }

    private var isOnWatchlist: Bool {
        guard let model, model.phase == .signedIn else { return false }
        return model.listState(.watchlist, seriesID: pick.id, fallback: pick.own == .watchlist).isOn ?? false
    }
}

/// As wide as `word` at least, so `ViewThatFits` passes over a type that
/// would break it.
private struct HoldsWord: ViewModifier {
    let word: String
    let token: KitFont

    func body(content: Content) -> some View {
        ZStack(alignment: .bottomLeading) {
            Text(verbatim: word)
                .kitFont(token)
                .lineLimit(1)
                .fixedSize()
                .hidden()
            content
        }
    }
}
