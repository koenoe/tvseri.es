import Core
import SwiftUI

/// A toy series' meta line (the web's `ShowMeta`): years, seasons, genre
/// with their icons, whole facts dropping from the end when the line is short.
struct ShowFacts: View {
    let tile: Home.Tile

    var body: some View {
        MetaRow(items: tile.metaItems)
    }
}
