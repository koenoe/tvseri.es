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

/// A block's overline ("SERIES", "PEOPLE") at ground 64%, 12 above its rows.
private struct SearchBlock<Content: View>: View {
    let title: LocalizedStringResource
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)
            content
        }
    }
}

private struct SeriesResultsGrid: View {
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

/// One series: the 2:3 poster (r10, a 1 pt ink-10% rim), its title and its
/// first year. It pushes the series page, zooming out of the poster, and
/// becomes a recent search.
private struct SeriesResultTile: View {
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
                        .lineLimit(1)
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

/// People: closed and held tall a sideways strip of 96 pt cells (a 64 pt
/// face, the name over two lines, the role); open wide the desktop cells on
/// the series' columns, with what they're known for. The person page isn't
/// built yet, so a person opens nothing.
private struct PeopleResults: View {
    let people: [SearchResults.PersonResult]

    @Environment(\.pose) private var pose

    var body: some View {
        if pose == .wide {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12, alignment: .top), count: 5), alignment: .leading, spacing: 24) {
                ForEach(people) { person in
                    PersonCell(person: person, face: 72, showsKnownFor: true)
                }
            }
        } else {
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: 12) {
                    ForEach(people) { person in
                        PersonCell(person: person, face: 64, showsKnownFor: false)
                            .frame(width: 96)
                    }
                }
            }
            .scrollIndicators(.hidden)
            .scrollClipDisabled()
        }
    }
}

private struct PersonCell: View {
    let person: SearchResults.PersonResult
    let face: CGFloat
    let showsKnownFor: Bool

    var body: some View {
        VStack(spacing: 0) {
            Picture(person.image, .face)
                .frame(width: face, height: face)
                .overlay(Circle().strokeBorder(.black.opacity(0.1), lineWidth: 1))
                .padding(.bottom, Spacing.s12)
            Text(person.name)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(Color.rkText)
                .lineLimit(2)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .top)
            if !person.role.isEmpty {
                MetaItem(text: person.role, glyph: .user13, color: .rkW64)
            }
            if showsKnownFor, !person.knownFor.isEmpty {
                MetaItem(text: person.knownFor, glyph: .star13, color: .rkW64)
            }
        }
        .padding(.vertical, Spacing.s4)
        .accessibilityElement(children: .combine)
    }
}
