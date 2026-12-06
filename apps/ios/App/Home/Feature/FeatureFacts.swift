import Core
import SwiftUI

extension Home.Tile {
    /// `ShowMeta`: years, seasons, the first genre, each with its icon (the
    /// server leaves an empty one out, so they're read in that order).
    var showMeta: [MetaItem] {
        let glyphs: [Glyph] = [.calendar13, .season13, .tag13]
        return zip(facts.prefix(3), glyphs).map { MetaItem(text: $0, glyph: $1) }
    }
}
