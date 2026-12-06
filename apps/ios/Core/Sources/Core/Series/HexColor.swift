/// A `#rrggbb` colour from the API (a series' ink), as 0–1 components. The
/// API already clamps it for contrast; the app corrects nothing and falls
/// back to the ground when it isn't six hex digits.
public struct HexColor: Sendable, Equatable {
    public let red: Double
    public let green: Double
    public let blue: Double

    public init?(_ text: String) {
        let digits = text.hasPrefix("#") ? text.dropFirst() : Substring(text)
        guard digits.count == 6, let value = UInt32(digits, radix: 16) else { return nil }
        red = Double((value >> 16) & 0xFF) / 255
        green = Double((value >> 8) & 0xFF) / 255
        blue = Double(value & 0xFF) / 255
    }
}
