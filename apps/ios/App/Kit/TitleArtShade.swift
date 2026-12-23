import Core
import SwiftUI

/// The shades under a picture's title art, in the art-shade colour, so
/// what sits there reads on any picture (the web's `TitleArtShade`, its
/// `titleArtSpec.ts`). The place names its layers, the lowest first.
struct TitleArtShade: View {
    nonisolated enum Layer: Hashable, Sendable {
        /// `FOOT_SHADE`: up from the foot, a little deeper at the web's `md`
        case foot(wide: Bool)
        /// `SIDE_FADE`: from the left, under words that run up a wide tile
        case side
        /// `TITLE_ART_EXTRA.stack`'s foot: words that reach the top of a
        /// narrow tile (a pass's written title); `toTheTop` for larger
        /// type, which fills the tile
        case words(toTheTop: Bool)
        /// The web's `OPENED_FLOOR`: solid that far up from the foot, for
        /// words and a panel that stand high on a picture
        case floor(solidTo: Double, clearAt: Double)

        /// From the foot up, or for `side` from the leading edge.
        var stops: [GlassDrawing.Stop] {
            let stops: [(alpha: Double, at: Double)] = switch self {
            case let .foot(wide): [(0.96, 0), wide ? (0.72, 0.42) : (0.6, 0.45), (0, wide ? 0.78 : 0.8)]
            case .side: [(0.96, 0), (0.7, 0.45), (0.1, 0.85)]
            case let .words(toTheTop): [(0.97, 0), (0.82, 0.5)] + (toTheTop ? [(0.62, 0.82), (0.58, 1)] : [(0.25, 0.82)])
            case let .floor(solidTo, clearAt): [(1, solidTo), (0, clearAt)]
            }
            return stops.map { .init(alpha: $0.alpha, at: $0.at) }
        }

        var from: UnitPoint { self == .side ? .leading : .bottom }
        var to: UnitPoint { self == .side ? .trailing : .top }
    }

    let layers: [Layer]
    /// The picture's own (`PictureInk`), where it goes on under the picture.
    var ink = Color(cgColor: PictureInk.none)

    var body: some View {
        ZStack {
            ForEach(layers, id: \.self) { layer in
                LinearGradient(
                    stops: layer.stops.map { .init(color: ink.opacity($0.alpha), location: $0.at) },
                    startPoint: layer.from,
                    endPoint: layer.to
                )
            }
        }
        .allowsHitTesting(false)
    }
}

/// A picture's colour darkened for what lies over and under it (the web's
/// `pictureShade`): half of it, so white words keep 4.5:1, and near-black
/// without a known one.
nonisolated enum PictureInk {
    static let none = CGColor(srgbRed: 12 / 255, green: 15 / 255, blue: 16 / 255, alpha: 1)

    static func of(_ hex: String) -> CGColor {
        guard let color = HexColor(hex), color != HexColor("#000000") else { return none }
        return CGColor(srgbRed: color.red / 2, green: color.green / 2, blue: color.blue / 2, alpha: 1)
    }
}
