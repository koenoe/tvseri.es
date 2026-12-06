import Core
import SwiftUI

struct SeriesResultsGrid: View {
    let series: [SearchResults.SeriesResult]

    @Environment(\.pose) private var pose

    var body: some View {
        LazyVGrid(columns: columns, alignment: .leading, spacing: 24) {
            ForEach(series) { item in
                SeriesResultTile(item: item)
            }
        }
    }

    /// Three across closed and held tall (the web's phone rows), five open wide.
    private var columns: [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: 12, alignment: .top), count: pose == .wide ? 5 : 3)
    }
}
