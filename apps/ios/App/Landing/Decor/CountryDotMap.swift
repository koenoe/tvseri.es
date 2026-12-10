import Core
import SwiftUI

/// A country's dotted world window (the web's `CountryDotMap`): the country
/// white, the rest of the world white at 16%, fading out on every side.
/// Decorative: drawn once into a layer (`drawingGroup`), so scrolling
/// moves a texture, never redraws the dots. A phone's window (390 × 420,
/// dots 4 and 3.5) closed and held tall; open wide the wider one (1440 ×
/// 600, dots 6 and 5).
struct CountryDotMap: View {
    let window: Landing.DotMap.Window
    let wide: Bool

    var body: some View {
        // The web's boxes (`grid.ts`): the dots from the top-left corner.
        let width: CGFloat = wide ? 1440 : 390
        let height: CGFloat = wide ? 600 : 420
        Canvas { context, _ in
            let own = wide ? 6.0 : 4.0
            let rest = wide ? 5.0 : 3.5
            var ownPath = Path()
            var restPath = Path()
            let pitch = window.pitch
            for (index, cell) in window.cells.enumerated() where cell != .sea {
                let x = Double(index % window.cols) * pitch + pitch / 2
                let y = Double(index / window.cols) * pitch + pitch / 2
                let size = cell == .own ? own : rest
                let dot = CGRect(x: x - size / 2, y: y - size / 2, width: size, height: size)
                if cell == .own { ownPath.addEllipse(in: dot) } else { restPath.addEllipse(in: dot) }
            }
            context.fill(restPath, with: .color(.white.opacity(0.16)))
            context.fill(ownPath, with: .color(.white))
        }
        .frame(width: width, height: height)
        .mask { fade(width: width, height: height) }
        .drawingGroup()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    /// The web's radial mask: opaque to 30%, 55% at 62%, gone at the edge.
    /// A phone's ellipse is 46% × 40% of the box at (58%, 42%); the wider
    /// one 576 × 410 at (864, 390).
    private func fade(width: CGFloat, height: CGFloat) -> some View {
        let radii = wide ? CGSize(width: 576, height: 410) : CGSize(width: width * 0.46, height: height * 0.40)
        let centre = wide ? CGPoint(x: 864, y: 390) : CGPoint(x: width * 0.58, y: height * 0.42)
        let gradient = Gradient(stops: [
            .init(color: .black, location: 0.3),
            .init(color: .black.opacity(0.55), location: 0.62),
            .init(color: .clear, location: 1),
        ])
        // A circle's gradient squashed into the ellipse.
        return Rectangle()
            .fill(RadialGradient(gradient: gradient, center: .center, startRadius: 0, endRadius: radii.width))
            .frame(width: radii.width * 2, height: radii.width * 2)
            .scaleEffect(x: 1, y: radii.height / radii.width)
            .position(centre)
            .frame(width: width, height: height, alignment: .topLeading)
    }
}
