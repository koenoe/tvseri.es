import Core
import SwiftUI

/// All-time favourites (the web's `Row look="hubRanked"`): the curated list
/// as one numbered row, each poster's place an outlined numeral behind it.
struct RankedRow: View {
    let shows: [DiscoverShow]

    var body: some View {
        let items = shows.enumerated().map { index, show in
            PosterRow.Item(id: show.id, poster: show.poster, title: show.title, rank: index + 1)
        }
        PosterRow(items: items, source: "discover-favourites")
    }
}
