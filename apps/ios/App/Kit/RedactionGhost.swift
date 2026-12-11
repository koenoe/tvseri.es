import SwiftUI

nonisolated extension RedactionReasons {
    /// Drawn on a placeholder answer (`placeholderPage()`): the view is a
    /// ghost, flat `Ghost` shapes with no value, colour, shadow or rim
    /// (DESIGN.md, Loading). The app's one check for it.
    var isGhost: Bool { contains(.placeholder) }
}
