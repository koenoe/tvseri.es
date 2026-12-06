import SwiftUI

extension Label where Title == Text, Icon == Image {
    /// A title with an icon: bars and menus show the icon (its SF Symbol,
    /// DESIGN.md, Icons), the overflow and VoiceOver the title. `bold`
    /// follows the reader's Bold Text for the two marks that stay the web's.
    init(_ title: LocalizedStringResource, glyph: Glyph, bold: Bool) {
        self.init {
            Text(title)
        } icon: {
            glyph.systemImage(bold: bold)
        }
    }
}
