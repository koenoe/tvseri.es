import SwiftUI

/// The big key's 144 × 80 still (`BigKey.tsx` Still): the next episode's
/// picture under a white veil and the spinner while it's marked; without
/// one, the outlined slot with the eye in rk-w40, the spinner taking the
/// eye's place.
struct BigKeyStill: View {
    /// The API's URL, '' for none.
    let still: String
    let glyph: Glyph
    let pending: Bool

    @Environment(\.remoteDensity) private var density

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: RemoteMetrics.stillRadius)
        ZStack {
            if still.isEmpty {
                shape.fill(Color.rkKey)
                KeyIcon(mark: .glyph(glyph), state: pending ? .pending : .off)
            } else {
                Picture(still, .still)
                if pending {
                    // The web's veil: white 55% over the picture.
                    Color.white.opacity(0.55)
                    KeyIcon(mark: .glyph(glyph), state: .pending)
                }
            }
        }
        .frame(width: density.stillSize.width, height: density.stillSize.height)
        .clipShape(shape)
        .overlay {
            shape.strokeBorder(still.isEmpty ? Color.rkLine : Color.black.opacity(0.1), lineWidth: 1)
        }
        .accessibilityHidden(true)
    }
}
