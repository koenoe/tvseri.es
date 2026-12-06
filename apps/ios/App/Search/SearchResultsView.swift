import Core
import SwiftUI

/// The web overlay's results, its rows made native: series as 2:3 posters
/// with title and year, people as a face, name and what they're known for.
struct SearchResultsView: View {
    let results: SearchResults

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s32) {
            if let status = results.status {
                Text(status)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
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
            SeriesResultsGrid(series: results.series)
        }
    }

    @ViewBuilder private var people: some View {
        if !results.people.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                ForEach(results.people) { person in
                    PersonResultRow(person: person)
                }
            }
        }
    }
}

private struct SeriesResultsGrid: View {
    let series: [SearchResults.SeriesResult]

    @Environment(\.pose) private var pose

    var body: some View {
        LazyVGrid(columns: columns, alignment: .leading, spacing: Spacing.s24) {
            ForEach(series) { item in
                SeriesResultTile(item: item)
            }
        }
    }

    /// Poster columns: 3 closed, 4 held tall, 6 open wide.
    private var columns: [GridItem] {
        let count = switch pose {
        case .closed: 3
        case .tall: 4
        case .wide: 6
        }
        return Array(repeating: GridItem(.flexible(), spacing: pose.gutter, alignment: .top), count: count)
    }
}

/// One series: its poster, title and first year; it pushes the series page,
/// zooming out of the poster.
private struct SeriesResultTile: View {
    let item: SearchResults.SeriesResult

    var body: some View {
        let route = SeriesRoute(id: item.id, source: "search")
        NavigationLink(value: route) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Picture(item.poster, .poster)
                VStack(alignment: .leading, spacing: 0) {
                    Text(item.title)
                        .kitFont(.tileTitle)
                        .foregroundStyle(.white)
                        .lineLimit(2)
                    if !item.year.isEmpty {
                        Text(item.year)
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
                .multilineTextAlignment(.leading)
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityElement(children: .combine)
    }
}

/// A person: face 40, name 600, and what they're known for. The person page
/// isn't built yet, so the row opens nothing.
private struct PersonResultRow: View {
    let person: SearchResults.PersonResult

    var body: some View {
        HStack(spacing: Spacing.s12) {
            Picture(person.image, .face)
                .frame(width: 40, height: 40)
            VStack(alignment: .leading, spacing: 0) {
                Text(person.name)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                if !line.isEmpty {
                    Text(line)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var line: String {
        person.knownFor.isEmpty ? person.role : person.knownFor
    }
}
