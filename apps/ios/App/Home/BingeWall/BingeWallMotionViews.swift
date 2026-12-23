import Core
import SwiftUI

/// What to binge's moving parts, one modifier each: only these read the
/// motion's numbers, and they set a transform, an opacity and what shows,
/// never a size, so a frame lays nothing out.

/// A wall at its size between two lengths, cut to the corner it shrinks into.
struct BingeWallLayerMotion: ViewModifier {
    let index: Int
    let zoom: BingeWallZoom
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        let layer = zoom.layer(index, at: motion.zoom)
        content
            .clipShape(BingeWallCut(rect: layer.cut.rect, corner: layer.cut.corner, within: layer.within))
            .scaleEffect(layer.scale, anchor: .bottomLeading)
            .opacity(layer.opacity)
    }
}

/// A picture's words: only near its wall's own length.
struct BingeWallWordsMotion: ViewModifier {
    let index: Int
    let zoom: BingeWallZoom
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        content.opacity(zoom.layer(index, at: motion.zoom).words)
    }
}

/// The shorter wall's name over its corner: it goes with the wall it's in.
struct BingeWallNameMotion: ViewModifier {
    let index: Int
    let zoom: BingeWallZoom
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        let layer = zoom.layer(index, at: motion.zoom)
        content
            .scaleEffect(layer.scale, anchor: .bottomLeading)
            .opacity(layer.name)
    }
}

/// All the walls: they change length in a fade under Reduce Motion, and
/// under an open card there's nothing of them to draw (its edge would show a
/// line of theirs).
struct BingeWallFade: ViewModifier {
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        content.opacity(motion.isCovered ? 0 : motion.wallFade)
    }
}

/// The opened picture as it grows out of its tile.
struct BingeCardPictureMotion: ViewModifier {
    let picture: BingePicture
    let flight: BingeCardFlight
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        let frame = flight.frame(of: picture, motion.grown)
        content
            .scaleEffect(frame.width / picture.frame(in: flight.card).width, anchor: .topLeading)
            .offset(x: frame.minX - flight.card.minX, y: frame.minY - flight.card.minY)
    }
}

/// The tile's picture over the card's other one, until that's there to see.
struct BingePassingMotion: ViewModifier {
    let isNeeded: Bool
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        content
            .opacity(isNeeded ? 1 : BingeCardFlight.passing(motion.grown))
            // The other one fades in under it first.
            .animation(.easeOut(duration: 0.2).delay(0.2), value: isNeeded)
    }
}

/// What darkens the card under its words.
struct BingeCardShadeMotion: ViewModifier {
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        content.opacity(BingeCardFlight.shade(motion.grown))
    }
}

/// What shows of the opened card, from its tile's frame to the whole wall.
struct BingeCardCutMotion: ViewModifier {
    let flight: BingeCardFlight
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        let grown = motion.grown
        content
            .clipShape(BingeWallCut(
                rect: flight.clip(grown).offsetBy(dx: -flight.card.minX, dy: -flight.card.minY),
                corner: BingeWallZoom.corner
            ))
            .opacity(BingeCardFlight.cover(grown) * motion.cardFade)
    }
}

/// The opened card's words and buttons, together, once there's room.
struct BingeCardWordsMotion: ViewModifier {
    let motion: BingeWallMotion

    func body(content: Content) -> some View {
        content.opacity(BingeCardFlight.words(motion.grown))
    }
}

/// A rounded frame inside its view: what's cut away draws nothing.
nonisolated struct BingeWallCut: Shape {
    let rect: CGRect
    let corner: CGFloat
    var within: BingeWallZoom.Cut?

    func path(in _: CGRect) -> Path {
        let path = Path(roundedRect: rect, cornerRadius: corner, style: .continuous)
        guard let within else { return path }
        return path.intersection(Path(roundedRect: within.rect, cornerRadius: within.corner, style: .continuous))
    }
}
