import Core
import SwiftUI

extension Home.Tile {
    /// The meta line's facts with their icons: by what each fact is when
    /// the server says (`meta`), else by place (year, seasons, genre), as
    /// answers from before it did.
    var metaItems: [MetaItem] {
        if let meta {
            return meta.map { MetaItem(text: $0.text, glyph: $0.kind.glyph) }
        }
        let glyphs: [Glyph] = [.calendar13, .season13, .tag13]
        return zip(facts.prefix(3), glyphs).map { MetaItem(text: $0, glyph: $1) }
    }
}

extension Home.Tile.Fact.Kind {
    /// The web's meta icons; a kind this build doesn't know draws none.
    var glyph: Glyph? {
        switch self {
        case .date: .calendar13
        case .seasons: .season13
        case .genres, .keyword: .tag13
        case .network: .tv16
        case .recommendation: .variantBurst13
        case .unknown: nil
        }
    }
}
