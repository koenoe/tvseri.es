import SwiftUI

/// The web's white `remote-surface` steps (TOKENS.md §6b), for the
/// Remote: each is the ground (#1c2223) mixed into white, or the
/// ground at an opacity, whatever the page colour.
extension Color {
    /// Labels, and icons when latched: the ground itself.
    static let rkText = Color(.ground)
    /// Key fill: ground 6%.
    static let rkKey = remoteMix(0.06)
    /// Pressed key: ground 10%.
    static let rkKeyPressed = remoteMix(0.10)
    /// Icons and captions at rest: ground 80%.
    static let rkW80 = remoteMix(0.80)
    /// Meta and overlines on white: ground 64%.
    static let rkW64 = remoteMix(0.64)
    /// A key's meta line and a disabled key's reason: ground 72% (5.2:1 on
    /// a key).
    static let rkMeta = remoteMix(0.72)
    /// Disabled text only: ground 40%.
    static let rkW40 = remoteMix(0.40)
    /// A key's bottom edge.
    static let rkEdge = Color(.ground).opacity(0.14)
    /// Hairlines and ghosts.
    static let rkLine = Color(.ground).opacity(0.07)

    private static func remoteMix(_ ground: Double) -> Color {
        // Explicit sRGB (`in: .device`) to match web's `color-mix(in srgb, ...)`.
        Color(.ground).mix(with: .white, by: 1 - ground, in: .device)
    }
}
