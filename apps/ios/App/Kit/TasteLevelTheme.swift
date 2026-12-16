import Core
import SwiftUI

/// Web compatibility palette (`lib/circle/levels.ts`): exact 6-tier RGB
/// colors, glow tints, step counts, and copy shared across `MatchCard`,
/// `FromYourCircle`, `BothWatch`, `CircleRow`, `CirclePersonCard`, and `TasteLevelMeter`.
struct TasteLevelTheme: Sendable, Equatable {
    let color: Color
    let glowTint: Double
    let litSteps: Int
    let word: String

    /// A ghost never shows a value or its colour (owner, 9 Dec): on a
    /// placeholder answer every tier is the neutral ghost, no tint, glow or
    /// lit step, keeping its word so the box it sizes stays the same.
    static func resolve(_ level: SeriesMe.TasteLevel?, redaction: RedactionReasons) -> TasteLevelTheme {
        let theme = resolve(level)
        guard redaction.isGhost else { return theme }
        return TasteLevelTheme(color: .white, glowTint: 0, litSteps: 0, word: theme.word)
    }

    static func resolve(_ level: SeriesMe.TasteLevel?) -> TasteLevelTheme {
        switch level {
        case .super:
            TasteLevelTheme(
                color: .superGreen,
                glowTint: 0.13,
                litSteps: 6,
                word: "Super"
            )
        case .veryHigh:
            TasteLevelTheme(
                color: Color(.sRGB, red: 180 / 255, green: 218 / 255, blue: 85 / 255),
                glowTint: 0.11,
                litSteps: 5,
                word: "Very high"
            )
        case .high:
            TasteLevelTheme(
                color: Color(.sRGB, red: 223 / 255, green: 208 / 255, blue: 90 / 255),
                glowTint: 0.10,
                litSteps: 4,
                word: "High"
            )
        case .medium:
            TasteLevelTheme(
                color: Color(.sRGB, red: 242 / 255, green: 185 / 255, blue: 95 / 255),
                glowTint: 0.09,
                litSteps: 3,
                word: "Medium"
            )
        case .low:
            TasteLevelTheme(
                color: Color(.sRGB, red: 255 / 255, green: 143 / 255, blue: 74 / 255),
                glowTint: 0.08,
                litSteps: 2,
                word: "Low"
            )
        case .veryLow:
            TasteLevelTheme(
                color: Color(.sRGB, red: 232 / 255, green: 133 / 255, blue: 122 / 255),
                glowTint: 0.07,
                litSteps: 1,
                word: "Very low"
            )
        case .unknown, nil:
            TasteLevelTheme(
                color: .white.opacity(0.75),
                glowTint: 0.04,
                litSteps: 0,
                word: ""
            )
        }
    }
}

extension Color {
    /// The Super tier's green, which the Profile's "New to you" and "Both
    /// love" marks share (the web's one hex).
    static let superGreen = Color(.sRGB, red: 143 / 255, green: 220 / 255, blue: 90 / 255)
    /// Words on that green ("New to you").
    static let superGreenInk = Color(.sRGB, red: 185 / 255, green: 236 / 255, blue: 149 / 255)
}
