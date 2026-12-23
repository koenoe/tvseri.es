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

    @Environment(\.kitWide) private var isWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AccessibilityFocusState private var isRead: Bool
    @State private var isPressed = false

    static let source = "binge-wall"
    private static let space = "tvseries.bingeCard"

    var body: some View {
        let show = pick.show
        let size = flight.card.size
        let art = CardArt(backdrop: show.backdrop, poster: "", color: show.color)
        let route = SeriesRoute(id: show.id, source: Self.source, color: show.color, hasAired: show.inferredHasAired())
        ZStack(alignment: .bottom) {
            picture(art, size: size)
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
                            cardSize: flight.part.size,
                            coordinateSpace: Self.space
                        )
                        .environment(\.kitWide, isWide && !isColumn)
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

    /// `CardBackdrop` over the picture's part of the card, its picture whole
    /// so it can be cut as its tile was: at rest the two are one drawing,
    /// which the glass is baked from. Under it the shade's own ink goes on.
    private func picture(_ art: CardArt, size: CGSize) -> some View {
        ZStack {
            Group {
                if art.picture.isEmpty {
                    Color(ink: art.color)
                } else {
                    Picture(art.picture, .hero, slot: .card)
                }
            }
            .frame(width: flight.picture.width, height: flight.picture.height)
            .modifier(BingeCardPictureMotion(flight: flight, motion: motion))
            WebCardHeroShade(size: flight.part.size, kitWide: isWide && !isColumn)
        }
        .frame(width: size.width, height: flight.part.height)
        .frame(height: size.height, alignment: .top)
        .background(WebGlass.cardShadeInk)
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
