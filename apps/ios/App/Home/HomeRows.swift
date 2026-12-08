import Core
import SwiftUI

extension PosterRow {
    /// Home's poster rows: Top Picks, Hidden gems (the web's `PosterRow`:
    /// posters only, no line under them).
    init(items: [Home.Tile], source: String) {
        self.init(
            items: items.map {
                Item(
                    id: $0.id,
                    poster: $0.poster,
                    title: $0.title,
                    color: $0.color,
                    hasAired: $0.inferredHasAired()
                )
            },
            source: source
        )
    }
}
