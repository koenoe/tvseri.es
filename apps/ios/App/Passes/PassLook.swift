import Core
import SwiftUI

/// A pass's colours, as the server sends them on each card, the Plex pass
/// and the Home strip: the brand, its ground, the pill's, and the lit
/// corner's cap (`lit`, `lit2`: fractions, worked out once on the server
/// so every line on the pass keeps 4.5:1, spec §1.1).
struct PassLook: Equatable {
    let brand: Color
    let ground: Color
    /// The ground with 7% white mixed in: the base's top
    let top: Color
    let lit: Double
    let lit2: Double
    let pillFill: Color
    let pillInk: Color

    init(brand: String, ground: String, lit: Double, lit2: Double, pillFill: String, pillInk: String) {
        self.brand = Color(hex: brand, fallback: .white)
        self.ground = Color(hex: ground, fallback: Color(.ground))
        let base = HexColor(ground) ?? HexColor("#14181c")!
        top = Color(.sRGB, red: Self.whiten(base.red), green: Self.whiten(base.green), blue: Self.whiten(base.blue))
        self.lit = lit
        self.lit2 = lit2
        self.pillFill = Color(hex: pillFill, fallback: .white)
        self.pillInk = Color(hex: pillInk, fallback: Color(.ink))
    }

    /// `color-mix(in srgb, ground, white 7%)`
    private static func whiten(_ channel: Double) -> Double {
        channel * 0.93 + 0.07
    }
}
