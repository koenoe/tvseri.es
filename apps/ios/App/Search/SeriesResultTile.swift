import Core
import SwiftUI

/// One series: the 2:3 poster (r10, a 1 pt ink-10% rim), its title and its
/// first year. It pushes the series page, zooming out of the poster, and
/// becomes a recent search.
struct SeriesResultTile: View {
    let item: SearchResults.SeriesResult

    @Environment(RecentSearches.self) private var recents

    var body: some View {
        let route = SeriesRoute(id: item.id, source: "search")
        NavigationLink(value: route) {
            VStack(alignment: .leading, spacing: 10) {
                Picture(item.poster, .poster)
                    .background(.black.opacity(0.05), in: .rect(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(.black.opacity(0.1), lineWidth: 1))
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.title)
                        .kitFont(.tileTitle)
                        .foregroundStyle(Color.rkText)
                        .lineLimit(2, reservesSpace: true)
                    if !item.year.isEmpty {
                        MetaItem(text: item.year, glyph: .calendar13, color: .rkW64)
                    }
                }
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .simultaneousGesture(TapGesture().onEnded {
            recents.add(RecentSearches.Item(id: item.id, title: item.title, poster: item.poster))
        })
        .accessibilityElement(children: .combine)
    }
}
