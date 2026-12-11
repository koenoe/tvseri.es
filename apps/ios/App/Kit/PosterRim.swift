import SwiftUI

extension View {
    /// A place's own rim over its poster, on top of `Picture`'s. A ghost
    /// poster has none: it's the one ghost, rimless (the web's `Ghost`), not
    /// an outlined box among the ghost blocks (owner, 11 Dec).
    func posterRim(cornerRadius: CGFloat, opacity: Double = 0.1) -> some View {
        modifier(PosterRim(cornerRadius: cornerRadius, opacity: opacity))
    }
}

private struct PosterRim: ViewModifier {
    let cornerRadius: CGFloat
    let opacity: Double

    @Environment(\.redactionReasons) private var redactionReasons

    func body(content: Content) -> some View {
        content.overlay {
            RoundedRectangle(cornerRadius: cornerRadius)
                .strokeBorder(.white.opacity(redactionReasons.contains(.placeholder) ? 0 : opacity), lineWidth: 1)
        }
    }
}
