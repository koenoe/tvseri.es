import Core
import SwiftUI

/// Pick one's fanned posters (the board's 375 × 236 deck, the web's
/// `PickDeck`): 132 pt posters, the pick in front with a 2 pt white ring and
/// a deep shadow, the rest fanned and dimmed behind it (`PickDeckPose`).
/// Only the pick opens its series, zooming out of its poster, and never
/// mid-roll; the deck is hidden from VoiceOver (the result names the pick and
/// its title opens it).
struct PickDeck: View {
    let items: [Home.Tile]
    let pick: Int
    let phase: PickPhase
    let seed: Int

    static let size = CGSize(width: 375, height: 236)
    private static let poster: CGFloat = 132

    var body: some View {
        ZStack {
            ForEach(Array(items.enumerated()), id: \.element.id) { index, tile in
                card(tile, index: index)
            }
        }
        .frame(width: Self.size.width, height: Self.size.height)
        .accessibilityHidden(true)
    }

    private func card(_ tile: Home.Tile, index: Int) -> some View {
        let front = phase != .shuffle && index == pick
        let pose = phase == .shuffle
            ? PickDeckPose.shuffle(card: index, seed: seed)
            : PickDeckPose.rest(pick: pick, card: index, count: items.count)
        let route = SeriesRoute(id: tile.id, source: Self.source, color: tile.color, backdrop: tile.backdrop)
        return NavigationLink(value: route) {
            Picture(tile.poster, .poster, radius: 10, title: tile.title)
                .frame(width: Self.poster)
                .overlay {
                    // brightness() as a black shade: the same pixels up to 1.
                    RoundedRectangle(cornerRadius: 10).fill(.black.opacity(pose.shade))
                }
                .overlay {
                    if front {
                        // Drawn strictly inside the poster's bounds (no negative
                        // padding) so UIKit's `.matchedTransitionSource` zoom
                        // clip never squares or offsets the white ring on pop.
                        RoundedRectangle(cornerRadius: 10).strokeBorder(.white, lineWidth: 2)
                    }
                }
                .shadow(color: .black.opacity(front ? 0.5 : 0.7), radius: front ? 15 : 12, y: front ? 12 : 10)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .allowsHitTesting(front && phase == .rest)
        .scaleEffect(pose.scale)
        .rotationEffect(.degrees(pose.rotation))
        // The board's front poster sits 8 from the deck's top, the rest 20.
        .offset(x: pose.x, y: pose.y + Self.frontTop - (Self.size.height - Self.poster * 1.5) / 2)
        .zIndex(pose.zIndex)
    }

    static let source = "pick-one"
    private static let frontTop: CGFloat = 8
}

/// A roll: gathered into a pile, then a spring back to rest round the new
/// pick (`usePickRoll`).
enum PickPhase {
    case rest, shuffle, settle
}
