import SwiftUI

extension View {
    /// Analytical rounded-rect drop shadow placed behind artwork (`shadowPath`)
    /// instead of an offscreen alpha-mask blur pass over decoded images.
    func posterDropShadow(
        cornerRadius: CGFloat,
        opacity: Double = 0.6,
        radius: CGFloat = 8,
        x: CGFloat = 0,
        y: CGFloat = 4
    ) -> some View {
        background {
            RoundedRectangle(cornerRadius: cornerRadius)
                .fill(.black)
                .shadow(color: .black.opacity(opacity), radius: radius, x: x, y: y)
                .allowsHitTesting(false)
        }
    }
}
