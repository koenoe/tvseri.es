import Artwork
import Core
import SwiftUI

/// Web `ShelfEmpty` / `EmptyPicks` (`library/_components/ShelfEmpty.tsx`):
/// calm day-zero card paired with suggested series poster tiles.
struct ProfileLibraryEmptyView: View {
    let empty: ProfileLibrary.EmptyState?
    let hasActiveFilter: Bool
    var onResetFilters: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        VStack(alignment: .leading, spacing: Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                HStack(spacing: 10) {
                    GlyphIcon(glyph: .library18, size: 18)
                        .foregroundStyle(.white.opacity(0.7))
                        .accessibilityHidden(true)

                    Text(empty?.title ?? "Nothing on this shelf")
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                }

                if let bodyText = empty?.body, !bodyText.isEmpty {
                    Text(bodyText)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.65))
                }

                if hasActiveFilter {
                    Button("Clear filters", action: onResetFilters)
                        .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                        .padding(.top, Spacing.s4)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(Spacing.s20)
            .background(.black.opacity(0.22), in: shape)

            if let suggestions = empty?.suggestions, !suggestions.isEmpty {
                let columns = Array(
                    repeating: GridItem(.flexible(), spacing: kitWide ? Spacing.s16 : Spacing.s12, alignment: .top),
                    count: ProfileLibraryView.columnCount(for: pose)
                )

                LazyVGrid(columns: columns, spacing: kitWide ? 28 : Spacing.s20) {
                    ForEach(suggestions) { suggestion in
                        let route = SeriesRoute(
                            id: suggestion.seriesId,
                            source: "profile-library-suggestion",
                            color: suggestion.backdropColor
                        )
                        NavigationLink(value: route) {
                            VStack(alignment: .leading, spacing: 10) {
                                Picture(suggestion.poster, .poster, radius: 10, title: suggestion.title)
                                    .aspectRatio(2 / 3, contentMode: .fit)
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 10)
                                            .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                                    }

                                Text(suggestion.title)
                                    .kitFont(kitWide ? .tileTitle : .meta, weight: .semibold)
                                    .foregroundStyle(.white)
                                    .lineLimit(1)
                            }
                        }
                        .buttonStyle(TileButton())
                        .seriesZoomSource(route)
                    }
                }
            }
        }
    }
}
