import Artwork
import Core
import SwiftUI

/// The pressed picture over the whole wall: its title art and facts, and the
/// nights it takes on the glass Continue watching's cards have. The whole
/// picture opens the series. Drawn at its full size from the first frame;
/// the motion only moves the picture and what shows of it.
struct BingeCard: View {
    let pick: Home.BingeWall.Pick
    let length: Home.BingeWall.Key
    /// The viewer's today.
    let day: String
    let flight: BingeCardFlight
    /// Everything in one column on the card's middle.
    let isColumn: Bool
    let motion: BingeWallMotion
    let losePoster: () -> Void

    @Environment(\.kitWide) private var isWide
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AccessibilityFocusState private var isRead: Bool
    @State private var isPressed = false
    /// The card's own pictures that are there to see.
    @State private var loaded: Set<BingePicture> = []

    static let source = "binge-wall"
    private static let space = "tvseries.bingeCard"

    var body: some View {
        let show = pick.show
        let size = flight.card.size
        let art = art
        let route = SeriesRoute(id: show.id, source: Self.source, color: show.color, hasAired: show.inferredHasAired())
        ZStack(alignment: .bottom) {
            pictures(art)
            BingeCardLink(route: route, isPressed: $isPressed)
                .accessibilityLabel(Text(verbatim: pick.label))
                .accessibilityHint(Text(verbatim: pick.open))
                .accessibilityFocused($isRead)
            VStack(alignment: isColumn ? .center : .leading, spacing: isWide ? Spacing.s20 : Spacing.s16) {
                head
                BingeNightsPanel(pick: pick, length: length, day: day, isColumn: isColumn)
                    .background {
                        WebBackdropGlass(
                            shape: RoundedRectangle(cornerRadius: 12),
                            tintOpacity: WebGlass.barTintOpacity,
                            art: art,
                            cardSize: size,
                            coordinateSpace: Self.space
                        )
                    }
            }
            .padding(isWide ? Spacing.s24 : Spacing.s16)
            .modifier(BingeCardWordsMotion(motion: motion))
        }
        .frame(width: size.width, height: size.height)
        .overlay(alignment: .topTrailing) {
            CloseCircleButton { motion.close() }
                .padding(isWide ? Spacing.s16 : Spacing.s12)
                .modifier(BingeCardWordsMotion(motion: motion))
        }
        .coordinateSpace(.named(Self.space))
        .modifier(BingeCardCutMotion(flight: flight, motion: motion))
        .scaleEffect(isPressed && !reduceMotion ? 0.98 : 1)
        .animation(.snappy(duration: 0.15), value: isPressed)
        .seriesZoomSource(route)
        .offset(x: flight.card.minX, y: flight.card.minY)
        // On its way back the wall under it can be pressed again.
        .allowsHitTesting(motion.isOpen)
        .accessibilityElement(children: .contain)
        .accessibilityHidden(!motion.isOpen)
        .accessibilityAction(.escape) { motion.close() }
        .onAppear { isRead = true }
    }

    /// The picture as it lies on the card at rest: what's drawn, and what
    /// the glass is baked from.
    private var art: CardArt {
        let show = pick.show
        let picture = flight.picture
        var art = CardArt(backdrop: BingePictureArt.url(of: picture, show), poster: "", color: show.color)
        art.scene = CardArt.Scene(
            picture: picture.frame(in: CGRect(origin: .zero, size: flight.card.size)),
            shades: floor + [.foot(wide: isWide && !isColumn)]
        )
        return art
    }

    /// Where the words stand higher than open wide, the colour comes up
    /// behind all of them.
    private var floor: [TitleArtShade.Layer] {
        if isColumn {
            // Open wide it's one column at the largest text alone, on a lower card.
            return [pose == .wide ? .floor(solidTo: 0.6, clearAt: 0.95) : .floor(solidTo: 0.38, clearAt: 0.72)]
        }
        return pose == .wide ? [] : [.floor(solidTo: 0.2, clearAt: 0.52)]
    }

    private func pictures(_ art: CardArt) -> some View {
        let ink = Color(cgColor: art.ink)
        return ZStack(alignment: .topLeading) {
            ink
            moving(flight.picture)
            if let passing = flight.passing {
                moving(passing).modifier(BingePassingMotion(isNeeded: !loaded.contains(flight.picture), motion: motion))
            }
        }
        .frame(width: flight.card.width, height: flight.card.height, alignment: .topLeading)
        // Over the card, not the stack, which is as tall as its tallest picture.
        .overlay {
            TitleArtShade(layers: art.scene?.shades ?? [], ink: ink)
                .modifier(BingeCardShadeMotion(motion: motion))
        }
    }

    private func moving(_ picture: BingePicture) -> some View {
        BingePictureArt(
            show: pick.show,
            picture: picture,
            size: picture.frame(in: flight.card).size,
            onLoad: { loaded.insert(picture) },
            onFailure: { if picture == .poster { losePoster() } }
        )
        .modifier(BingeCardPictureMotion(picture: picture, flight: flight, motion: motion))
    }

    /// Under the finger it's the picture's link, which lies below it.
    private var head: some View {
        let show = pick.show
        let room = flight.card.width - Spacing.s24 * 2
        let cap = isWide ? CGSize(width: 260, height: 64) : CGSize(width: 200, height: 48)
        return VStack(alignment: isColumn ? .center : .leading, spacing: Spacing.s12) {
            HeldTitleArt(
                tile: show,
                variant: .feature,
                cap: show.logo.isEmpty ? CGSize(width: room, height: cap.height) : cap,
                centred: isColumn
            )
            MetaRow(items: BingeWallTile.facts(show), alignment: isColumn ? .center : .leading)
        }
        .padding(.horizontal, Spacing.s4)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// The link the whole picture is. It draws nothing itself: the card shows
/// its press, so picture, words and panel give together.
private struct BingeCardLink: View {
    let route: SeriesRoute
    @Binding var isPressed: Bool

    /// The zoom source's, which starts loading the page.
    @Environment(\.tilePress) private var outer

    var body: some View {
        NavigationLink(value: route) {
            Color.clear.contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .environment(\.tilePress, TilePress { pressed in
            outer?.changed(pressed)
            isPressed = pressed
        })
    }
}
