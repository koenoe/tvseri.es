import Core
import SwiftUI

/// Pick one's fanned posters (the web's `PickDeck` + `pick/layout.ts`):
/// `180 × 270` (`rounded-12`) posters in a `336 pt` tall coordinate space,
/// the pick in front with a `2 pt` white ring and deep shadow, the rest fanned
/// symmetrically behind it (`PickDeckPose`). Only the pick opens its series,
/// zooming out of its poster, and never mid-roll.
struct PickDeck: View {
    let items: [Home.Tile]
    let pick: Int
    let phase: PickPhase
    let seed: Int
    var fanSpread: CGFloat = 1

    /// The web's `PickGhost`: flat ghost cards in the fan, with no shade,
    /// ring, edge or shadow (a black, shadowed fan read as holes, 11 Dec).
    @Environment(\.redactionReasons) private var redactionReasons

    /// Unscaled height matching web's `DECK_BOX = h-[336px]`.
    static let baseHeight: CGFloat = 336
    /// Unscaled poster width matching web's `DECK_CARD = w-[180px] h-[270px]`.
    static let posterWidth: CGFloat = 180
    static let source = "pick-one"

    /// Total unscaled horizontal width of a 7-card fan for `fanSpread`.
    static func unscaledWidth(for fanSpread: CGFloat) -> CGFloat {
        // Outer card at offset ±3: center x = (354 - 72) * fanSpread = 282 * fanSpread,
        // plus ~95 pt half-width of rotated 0.7× poster on each side.
        2 * (282 * fanSpread + 95)
    }

    var body: some View {
        ZStack {
            ForEach(Array(items.enumerated()), id: \.element.id) { index, tile in
                card(tile, index: index)
            }
        }
        .frame(width: Self.unscaledWidth(for: fanSpread), height: Self.baseHeight)
        .accessibilityHidden(true)
    }

    private func card(_ tile: Home.Tile, index: Int) -> some View {
        let front = phase != .shuffle && index == pick
        let pose = phase == .shuffle
            ? PickDeckPose.shuffle(card: index, seed: seed)
            : PickDeckPose.rest(pick: pick, card: index, count: items.count, fanSpread: fanSpread)
        let route = SeriesRoute(id: tile.id, source: Self.source, color: tile.color, backdrop: tile.backdrop, hasAired: tile.inferredHasAired())
        let finish: Double = redactionReasons.contains(.placeholder) ? 0 : 1
        return NavigationLink(value: route) {
            Picture(tile.poster, .poster, radius: 12, title: tile.title)
                .frame(width: Self.posterWidth)
                .overlay {
                    RoundedRectangle(cornerRadius: 12).fill(.black.opacity(pose.shade * finish))
                }
                .overlay {
                    if front {
                        // Drawn strictly inside the poster's bounds so UIKit's
                        // `.matchedTransitionSource` zoom clip stays rounded.
                        RoundedRectangle(cornerRadius: 12).strokeBorder(.white.opacity(finish), lineWidth: 2)
                    } else {
                        RoundedRectangle(cornerRadius: 12).strokeBorder(.black.opacity(0.4 * finish), lineWidth: 1)
                    }
                }
                .shadow(color: .black.opacity((front ? 0.8 : 0.65) * finish), radius: front ? 24 : 18, y: front ? 16 : 12)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .allowsHitTesting(front && phase == .rest)
        .scaleEffect(pose.scale)
        .rotationEffect(.degrees(pose.rotation))
        .offset(x: pose.x, y: pose.y)
        .zIndex(pose.zIndex)
    }
}

/// A roll: gathered into a pile, then a spring back to rest round the new
/// pick (`usePickRoll`).
enum PickPhase {
    case rest, shuffle, settle
}
