import SwiftUI

/// The toys' icons that `Glyph` doesn't carry yet (the boards' drawings,
/// named by their SF Symbol). One place, so they move to `GlyphIcon` in one
/// change once `Glyph` gains them: versus, shuffle, link, chevrons, arrow,
/// tv and map pin. Sized and weighted as `GlyphIcon` does: the text style's
/// size, a weight up with Bold Text.
struct ToyIcon: View {
    enum Name: String {
        /// "Similar. Which first?": two arrows passing.
        case versus = "arrow.left.arrow.right"
        /// Another pair, Another path.
        case shuffle
        /// Connected by's label.
        case link
        case chevronRight = "chevron.right"
        case chevronLeft = "chevron.left"
        case chevronUp = "chevron.up"
        case chevronDown = "chevron.down"
        /// Open {series}.
        case arrowRight = "arrow.right"
        /// What's on's label.
        case tv
        /// "Set in Baltimore".
        case pin = "mappin"
    }

    let name: Name
    var textStyle: Font.TextStyle = .footnote

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Image(systemName: name.rawValue)
            .font(.system(textStyle, weight: legibility == .bold ? .semibold : .regular))
            .accessibilityHidden(true)
    }
}
