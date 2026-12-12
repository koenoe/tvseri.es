import SwiftUI

nonisolated extension RedactionReasons {
    /// Drawn on a placeholder answer (`placeholderPage()`): the view is a
    /// ghost, flat `Ghost` shapes with no value, colour, shadow or rim
    /// (DESIGN.md, Loading). The app's one check for it.
    var isGhost: Bool { contains(.placeholder) }
}

/// A colour a ghost never shows (DESIGN.md, Loading). Redaction keeps a
/// view's foreground style, so a tinted glyph or word on a placeholder
/// answer drew as a block of its colour (owner, 12 Dec: the IMDb star a
/// yellow block on a loading series page). In a ghost this resolves to the
/// ghost's plain white, as the untinted words beside it; elsewhere it is the
/// colour itself. Every tint that can show on a placeholder takes it.
nonisolated struct GhostlessTint: ShapeStyle {
    let color: Color

    /// A ghost's glyph and words: the meta white every quiet line uses.
    static let ghost = Color.white.opacity(0.6)

    func resolve(in environment: EnvironmentValues) -> Color {
        environment.redactionReasons.isGhost ? Self.ghost : color
    }
}

extension ShapeStyle where Self == GhostlessTint {
    /// `color`, or the ghost's plain white on a placeholder answer.
    static func ghostless(_ color: Color) -> GhostlessTint { GhostlessTint(color: color) }
}
