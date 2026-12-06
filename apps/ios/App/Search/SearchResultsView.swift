import Core
import SwiftUI

/// The results on the white panel, the web's blocks: Series as a poster
/// grid (three across, five open wide) and People (a strip of faces closed
/// and held tall, the desktop cells with role and known-for open wide), the
/// best match's block first; or the server's status line ("Nothing for …").
struct SearchResultsView: View {
    let results: SearchResults

    var body: some View {
        VStack(alignment: .leading, spacing: 32) {
            if let status = results.status, results.series.isEmpty, results.people.isEmpty {
                Text(status)
                    .kitFont(.bodySm)
                    .foregroundStyle(Color.rkW64)
                    .padding(.vertical, Spacing.s24)
            }
            if results.first == .people {
                people
                series
            } else {
                series
                people
            }
        }
    }

    @ViewBuilder private var series: some View {
        if !results.series.isEmpty {
            SearchBlock(title: .searchSeries) {
                SeriesResultsGrid(series: results.series)
            }
        }
    }

    @ViewBuilder private var people: some View {
        if !results.people.isEmpty {
            SearchBlock(title: .searchPeople) {
                PeopleResults(people: results.people)
            }
        }
    }
}
