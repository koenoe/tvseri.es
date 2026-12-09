import SwiftUI

/// The web's card shade (`UpNextArt.tsx`) as data, so the sharp card and its
/// baked glass draw one recipe. Wide: the left fade and the vignette; phone:
/// the foot's fade.
nonisolated enum CardShade {
    nonisolated enum Layer: Hashable, Sendable {
        case linear([GlassDrawing.Stop], from: UnitPoint, to: UnitPoint)
        case radial([GlassDrawing.Stop], startRadius: CGFloat, endRadius: CGFloat)
    }

    static func layers(size: CGSize, kitWide: Bool) -> [Layer] {
        if kitWide {
            [
                .linear([.init(alpha: 0.7, at: 0), .init(alpha: 0.28, at: 0.5), .init(alpha: 0, at: 1)], from: .leading, to: .trailing),
                .radial([.init(alpha: 0, at: 0), .init(alpha: 0.7, at: 1)], startRadius: 80, endRadius: max(size.width, size.height) * 0.65),
            ]
        } else {
            [.linear([.init(alpha: 1, at: 0), .init(alpha: 0.5, at: 0.45), .init(alpha: 0, at: 1)], from: .bottom, to: .top)]
        }
    }

    /// The shade over `rect` in a bake.
    static func draw(_ context: CGContext, in rect: CGRect, kitWide: Bool) {
        for layer in layers(size: rect.size, kitWide: kitWide) {
            switch layer {
            case let .linear(stops, from, to):
                GlassDrawing.linear(context, stops, color: WebGlass.cardShadeCGColor, in: rect, from: from, to: to)
            case let .radial(stops, startRadius, endRadius):
                GlassDrawing.radial(context, stops, color: WebGlass.cardShadeCGColor, in: rect, startRadius: startRadius, endRadius: endRadius)
            }
        }
    }
}
