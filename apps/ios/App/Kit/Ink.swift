import Core
import SwiftUI

extension Color {
    /// A series' ink, the page ground, from the API's `#rrggbb` (already
    /// clamped for contrast there), or the app's ground without one.
    init(ink hex: String) {
        if let color = HexColor(hex) {
            self.init(.sRGB, red: color.red, green: color.green, blue: color.blue)
        } else {
            self.init(.ground)
        }
    }

    /// A colour the API sends as `#rrggbb` (a service's brand), or
    /// `fallback` when it isn't one.
    init(hex: String, fallback: Color) {
        if let color = HexColor(hex) {
            self.init(.sRGB, red: color.red, green: color.green, blue: color.blue)
        } else {
            self = fallback
        }
    }

    /// The web's star, before an IMDb rating only.
    static let star = Color(.sRGB, red: 0xFD / 255, green: 0xE0 / 255, blue: 0x47 / 255)
    /// The web's cyan: Next up.
    static let cyan = Color(.sRGB, red: 0, green: 1, blue: 1)
    /// The web's pink below 18 pt (pink-light): an upcoming day.
    static let pinkLight = Color(.sRGB, red: 1, green: 0x4D / 255, blue: 0xA6 / 255)
    /// The web's pink, for marks rather than words.
    static let pink = Color(.sRGB, red: 1, green: 0, blue: 0x80 / 255)
}
