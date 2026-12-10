import SwiftUI

extension View {
    /// The web's card surface (`CARD_SURFACE`, `ui/card/cardStyles.ts`): 16
    /// round, white/4 with a 1 pt white/6 inner edge. Discover's Go deeper
    /// cards, a landing's Where to start picks and its end card.
    func cardSurface() -> some View {
        background(.white.opacity(0.04), in: .rect(cornerRadius: 16))
            .overlay { RoundedRectangle(cornerRadius: 16).strokeBorder(.white.opacity(0.06), lineWidth: 1) }
    }
}
