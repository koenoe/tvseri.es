import Core
import SwiftUI

/// One side of a Versus pair (the web's `VersusPoster`: `150 pt` poster,
/// `rounded-12`, `10 pt` gap, single-line truncated `15 pt` semibold title).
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
            VStack(spacing: 10) {
                Picture(side.poster, .poster, radius: 12, title: side.title)
                    .opacity(state == .out ? 0.4 : 1)
                    .overlay {
                        if state == .chosen {
                            RoundedRectangle(cornerRadius: 12)
                                .strokeBorder(.white, lineWidth: 3)
                                .padding(-3)
                        }
                    }
                    .shadow(color: .black.opacity(0.35), radius: 9, y: 10)
                Text(verbatim: side.title)
                    // The web's 15/20 (`versus/layout.ts`).
                    .kitFont(.tileTitle, size: 15)
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.center)
                    .lineLimit(1)
            }
            .animation(.easeOut(duration: 0.25), value: state)
        }
        .buttonStyle(TileButton())
        .accessibilityLabel(side.title)
        .accessibilityAddTraits(state == .chosen ? .isSelected : [])
    }
}
