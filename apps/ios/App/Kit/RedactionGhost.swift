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

extension View {
    /// A ghost's words in the box the real ones take. Redaction gives every
    /// character one width (some 7 pt), so a line that wraps when loaded may
    /// not as a ghost: the real words size it unseen, the bars lie in it.
    /// For words that are the answer's own (a title, a hint's).
    func ghostKeepsItsSize() -> some View { modifier(GhostKeepsItsSize()) }
}

private struct GhostKeepsItsSize: ViewModifier {
    @Environment(\.redactionReasons) private var redaction

    func body(content: Content) -> some View {
        if redaction.isGhost {
            content
                .unredacted()
                .hidden()
                .overlay(alignment: .topLeading) { content }
        } else {
            content
        }
    }
}
