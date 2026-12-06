import Core
import SwiftUI

/// One side of a Versus pair (the board's 160 pt `k-poster` and its
/// tile-title, two lines, centred, 8 under it; the web's `VersusPoster`).
/// Picked it carries a 3 pt white ring; while the other side is picked its
/// picture dims to 40%, the name staying white so the dim costs no contrast.
struct VersusPoster: View {
    enum Look {
        case idle, chosen, out
    }

    let side: Home.Toy.Versus.Side
    let state: Look
    let tap: () -> Void

    var body: some View {
        Button(action: tap) {
            VStack(spacing: Spacing.s8) {
                Picture(side.poster, .poster, radius: 10, title: side.title)
                    .opacity(state == .out ? 0.4 : 1)
                    .overlay {
                        if state == .chosen {
                            RoundedRectangle(cornerRadius: 10)
                                .strokeBorder(.white, lineWidth: 3)
                                .padding(-3)
                        }
                    }
                    .shadow(color: .black.opacity(0.35), radius: 9, y: 10)
                Text(verbatim: side.title)
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.center)
                    .lineLimit(2, reservesSpace: true)
            }
            .animation(.easeOut(duration: 0.25), value: state)
        }
        .buttonStyle(TileButton())
        .accessibilityLabel(side.title)
        .accessibilityAddTraits(state == .chosen ? .isSelected : [])
    }
}
