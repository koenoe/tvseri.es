import Core
import SwiftUI

/// A service card's ground, as the web's `AppCard`: colour means live. A
/// connected card is a brand-tinted panel on the brand's ground; an
/// available one is neutral, with a 2 pt top edge in its brand colour; one
/// the app can't connect is quieter still, with no brand at all. Each is a
/// layer of its own, so the colour fades in and out, never switches. The
/// server says which (`surface`).
struct ConnectionCardSurface: View {
    let colours: ConnectionCard.Colours
    let surface: ConnectionCard.Surface
    /// The brand's wash; nil: the web's `BRAND_TINT`, or `PALE_TINT` for a
    /// near-white brand
    var tint: Tint?

    private var connected: Bool { surface == .connected }
    private var unavailable: Bool { surface == .unavailable }

    var body: some View {
        let brand = Color(hex: colours.brand, fallback: .white)
        let tint = tint ?? Tint(pale: Self.isPale(colours.brand))
        let shape = RoundedRectangle(cornerRadius: Self.radius)
        ZStack {
            shape
                .fill(.white.opacity(unavailable ? 0.02 : 0.035))
                .overlay(alignment: .top) {
                    brand.frame(height: 2).opacity(unavailable ? 0 : 1)
                }
                .overlay { shape.strokeBorder(.white.opacity(unavailable ? 0.05 : 0.07), lineWidth: 1) }
                .clipShape(shape)
            shape
                .fill(Color(hex: colours.ground, fallback: Color(.ground)))
                .overlay {
                    shape.fill(LinearGradient(
                        stops: [
                            .init(color: brand.opacity(tint.top), location: 0),
                            .init(color: brand.opacity(tint.mid), location: 0.28),
                            .init(color: brand.opacity(tint.end), location: 1),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    ))
                }
                .overlay { shape.strokeBorder(brand.opacity(tint.edge), lineWidth: 1) }
                .opacity(connected ? 1 : 0)
        }
        .animation(.easeOut(duration: 0.36), value: surface)
        .accessibilityHidden(true)
    }

    static let radius: CGFloat = 20

    /// The web's `BRAND_TINT` and, for a near-white brand (Apple TV+'s
    /// silver, HBO Max's white), the lighter `PALE_TINT`.
    struct Tint {
        let top, mid, end, edge: Double

        init(pale: Bool) {
            (top, mid, end, edge) = pale ? (0.10, 0.06, 0.05, 0.20) : (0.20, 0.12, 0.10, 0.30)
        }

        private init(top: Double, mid: Double, end: Double, edge: Double) {
            (self.top, self.mid, self.end, self.edge) = (top, mid, end, edge)
        }

        /// Plex's own (the web's `PLEX_BRAND.surface`): gold needs a
        /// stronger tint than the other brands to read as its colour
        static let plex = Tint(top: 0.24, mid: 0.14, end: 0.12, edge: 0.35)
    }

    private static func isPale(_ hex: String) -> Bool {
        guard let colour = HexColor(hex) else { return false }
        return min(colour.red, colour.green, colour.blue) > 0.6
    }
}
