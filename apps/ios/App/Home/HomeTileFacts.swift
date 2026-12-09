import Core
import SwiftUI

extension Home.Tile {
    /// The meta line's facts with the icons the server names.
    var metaItems: [MetaItem] {
        meta.map { MetaItem(text: $0.text, glyph: $0.icon.glyph) }
    }
}
