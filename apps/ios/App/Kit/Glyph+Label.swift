import SwiftUI

extension Label where Title == Text, Icon == Image {
    /// A title with one of our glyphs: bars and menus show the glyph, the
    /// overflow and VoiceOver the title. `bold` follows the reader's Bold
    /// Text (`legibilityWeight`), as an SF Symbol would.
    init(_ title: LocalizedStringResource, glyph: Glyph, bold: Bool) {
        self.init {
            Text(title)
        } icon: {
            Image(glyph.image(bold: bold))
        }
    }
}
