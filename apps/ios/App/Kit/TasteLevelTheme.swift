import Core
import SwiftUI

/// Web compatibility palette (`lib/circle/levels.ts`): exact 6-tier RGB
/// colors, glow tints and step counts shared across `MatchCard`,
/// `FromYourCircle`, `BothWatch`, `CircleRow`, `CirclePersonCard`, and `TasteLevelMeter`.
struct TasteLevelTheme: Sendable, Equatable {
    let color: Color
    let glowTint: Double
    let litSteps: Int

    /// A ghost never shows a value or its colour (owner, 9 Dec): on a
    /// placeholder answer every tier is the neutral ghost, no tint, glow or
    /// lit step. Its word (`TasteLevel.word`) stays, so the box it sizes does.
    static func resolve(_ level: SeriesMe.TasteLevel?, redaction: RedactionReasons) -> TasteLevelTheme {
        let theme = resolve(level)
        guard redaction.isGhost else { return theme }
        return TasteLevelTheme(color: .white, glowTint: 0, litSteps: 0)
    }

    static func resolve(_ level: SeriesMe.TasteLevel?) -> TasteLevelTheme {
        switch level {
        case .super: TasteLevelTheme(color: .superGreen, glowTint: 0.13, litSteps: 6)
        case .veryHigh: TasteLevelTheme(color: rgb(180, 218, 85), glowTint: 0.11, litSteps: 5)
        case .high: TasteLevelTheme(color: rgb(223, 208, 90), glowTint: 0.10, litSteps: 4)
        case .medium: TasteLevelTheme(color: rgb(242, 185, 95), glowTint: 0.09, litSteps: 3)
        case .low: TasteLevelTheme(color: rgb(255, 143, 74), glowTint: 0.08, litSteps: 2)
        case .veryLow: TasteLevelTheme(color: rgb(232, 133, 122), glowTint: 0.07, litSteps: 1)
        case .unknown, nil: TasteLevelTheme(color: .white.opacity(0.75), glowTint: 0.04, litSteps: 0)
        }
    }

    private static func rgb(_ red: Double, _ green: Double, _ blue: Double) -> Color {
        Color(.sRGB, red: red / 255, green: green / 255, blue: blue / 255)
    }
}

extension Color {
    /// The Super tier's green, which the Profile's "New to you" and "Both
    /// love" marks share (the web's one hex).
    static let superGreen = Color(.sRGB, red: 143 / 255, green: 220 / 255, blue: 90 / 255)
    /// Words on that green ("New to you").
    static let superGreenInk = Color(.sRGB, red: 185 / 255, green: 236 / 255, blue: 149 / 255)
}
