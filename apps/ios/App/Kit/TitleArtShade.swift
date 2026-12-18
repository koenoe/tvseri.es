import SwiftUI

/// The shades under a picture's title art, in the art-shade colour, so
/// what sits there reads on any picture (the web's `TitleArtShade`, its
/// `titleArtSpec.ts`). The place names its layers, the lowest first.
struct TitleArtShade: View {
    enum Layer: Hashable {
        /// `FOOT_SHADE`: up from the foot, a little deeper at the web's `md`
        case foot(wide: Bool)
        /// `SIDE_FADE`: from the left, under words that run up a wide tile
        case side
        /// `TITLE_ART_EXTRA.stack`'s foot: words that reach the top of a
        /// narrow tile (a pass's written title); `toTheTop` for larger
        /// type, which fills the tile
        case words(toTheTop: Bool)
    }

    let layers: [Layer]

    var body: some View {
        ZStack {
            ForEach(layers, id: \.self) { layer in
                switch layer {
                case let .foot(wide):
                    gradient([(0.96, 0), wide ? (0.72, 0.42) : (0.6, 0.45), (0, wide ? 0.78 : 0.8)], from: .bottom, to: .top)
                case .side:
                    gradient([(0.96, 0), (0.7, 0.45), (0.1, 0.85)], from: .leading, to: .trailing)
                case let .words(toTheTop):
                    gradient([(0.97, 0), (0.82, 0.5)] + (toTheTop ? [(0.62, 0.82), (0.58, 1)] : [(0.25, 0.82)]), from: .bottom, to: .top)
                }
            }
        }
        .allowsHitTesting(false)
    }

    private func gradient(_ stops: [(alpha: Double, at: Double)], from: UnitPoint, to: UnitPoint) -> LinearGradient {
        let shade = Color(.sRGB, red: 12 / 255, green: 15 / 255, blue: 16 / 255)
        return LinearGradient(stops: stops.map { .init(color: shade.opacity($0.alpha), location: $0.at) }, startPoint: from, endPoint: to)
    }
}
