import Core
import SwiftUI

/// A section under Discover's lens grid, in the web's order: today's
/// network's Essentials, the numbered All-time favourites, Go deeper's
/// cards, and Genre's tiles. Each heads itself as its web section does, or
/// draws the web's failed line with Try again in its room.
struct DiscoverSectionView: View {
    let section: Discover.Section
    let retry: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.headGap) {
            header
                .padding(.horizontal, Spacing.page)
            if section.failed {
                ZStack {
                    Ghost(shape: RoundedRectangle(cornerRadius: 14), look: .failed)
                    RetryLine(message: .homeSectionUnavailable(section.title), retry: retry)
                        .padding(.horizontal, Spacing.s16)
                }
                .frame(height: failedHeight)
                .padding(.horizontal, Spacing.page)
            } else {
                content
            }
        }
    }

    @ViewBuilder private var header: some View {
        if section.kind == .essentials, let essentials = section.essentials, !section.failed {
            EssentialsHeader(title: section.title, essentials: essentials)
        } else {
            SectionHeader(verbatim: section.title, subtitle: section.subtitle, subtitleGlyph: subtitleGlyph, style: .row)
        }
    }

    @ViewBuilder private var content: some View {
        switch section.kind {
        case .essentials:
            VStack(alignment: .leading, spacing: Spacing.s8) {
                PosterRow(items: posters, source: "discover-\(section.id)")
                if let essentials = section.essentials {
                    EssentialsAllRow(essentials: essentials)
                        .padding(.horizontal, Spacing.page)
                }
            }
        case .favourites:
            PosterRow(items: posters, source: "discover-\(section.id)")
        case .goDeeper:
            GoDeeperRow(cards: section.cards)
        case .genre:
            DiscoverLensGrid(tiles: section.tiles, calmGlyph: .tag18, leads: false, retry: retry)
                .padding(.horizontal, Spacing.page)
        case .unknown:
            EmptyView()
        }
    }

    private var posters: [PosterRow.Item] {
        let ranked = section.kind == .favourites
        return section.shows.enumerated().map { index, show in
            PosterRow.Item(id: show.id, poster: show.poster, title: show.title, rank: ranked ? index + 1 : nil)
        }
    }

    /// The web's subtitle marks (`AllTimeFavourites`, Genre's ruler note).
    private var subtitleGlyph: Glyph? {
        switch section.kind {
        case .favourites: .rule13
        default: nil
        }
    }

    /// About the loaded section's height, so a retry that lands moves the
    /// page below as little as a first load does.
    private var failedHeight: CGFloat {
        switch section.kind {
        case .goDeeper: 360
        case .genre: DiscoverLensGrid.tileHeight * 2 + pose.gutter
        default: pose.posterWidth * 3 / 2
        }
    }
}

/// Essentials' title (the web's `EssentialsTitle`): the day's network's
/// logo, or its name without one, then "Essentials"; the logo opens the
/// network's landing.
private struct EssentialsHeader: View {
    let title: String
    let essentials: Discover.Essentials

    var body: some View {
        HStack(alignment: .center, spacing: Spacing.s12) {
            if let route = DiscoverRoute(essentials.target) {
                NavigationLink(value: route) { mark }
                    .buttonStyle(.plain)
                    .accessibilityLabel(Text(verbatim: essentials.name))
            } else {
                mark
            }
            Text(verbatim: title)
                .kitFont(.title2)
                .foregroundStyle(.white)
                .lineLimit(1)
                .layoutPriority(1)
                .accessibilityAddTraits(.isHeader)
        }
        .frame(maxWidth: .infinity, minHeight: 28, alignment: .leading)
    }

    @ViewBuilder private var mark: some View {
        if let logo = essentials.logo, !logo.src.isEmpty {
            LogoMark(network: logo.src, name: essentials.name, alignment: .leading, size: CGSize(width: 20 * min(max(logo.ratio, 1), 6), height: 20))
                .kitFont(.title2)
                .foregroundStyle(.white)
                .lineLimit(1)
                .modifier(Silhouette(on: logo.silhouette))
                .frame(minHeight: 44)
                .contentShape(.rect)
        } else {
            Text(verbatim: essentials.name)
                .kitFont(.title2)
                .foregroundStyle(.white)
                .frame(minHeight: 44)
        }
    }
}

/// A phone's "All 244 HBO series" row under Essentials' posters (the web's
/// `ESSENTIALS_ALL_ROW`): the network's landing.
private struct EssentialsAllRow: View {
    let essentials: Discover.Essentials

    var body: some View {
        if let route = DiscoverRoute(essentials.target), !essentials.all.isEmpty {
            NavigationLink(value: route) {
                HStack(spacing: Spacing.s8) {
                    GlyphIcon(glyph: .arrowRight16, size: 14, textStyle: .footnote)
                        .accessibilityHidden(true)
                    Text(verbatim: essentials.all)
                        .kitFont(.meta, weight: .medium)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.8))
                .frame(minHeight: 44)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
        }
    }
}

/// A dark logo on the dark page drawn white (the web's `silhouette`).
struct Silhouette: ViewModifier {
    let on: Bool

    func body(content: Content) -> some View {
        if on {
            content
                .colorMultiply(.black)
                .colorInvert()
        } else {
            content
        }
    }
}
