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

    /// A tab: the boards' own line glyph (the web's set, 22 pt, its stroke a
    /// step heavier with Bold Text) as a template image, so the system bar
    /// tints it and draws the selected pill. The tab bar is the one place the
    /// web's glyphs stay over SF Symbols (owner, 6 Dec).
    init(tab title: LocalizedStringResource, glyph: Glyph, bold: Bool) {
        self.init {
            Text(title)
        } icon: {
            Image(glyph.image(bold: bold)).renderingMode(.template)
        }
    }
}
