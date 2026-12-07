import Core
import SwiftUI

/// The scrollable results/recent/ghost/status content inside `SearchOverlay`
/// (`Search-redesign.dc.html`): uses the white Remote palette (`rk-*`),
/// static ghosts with no shimmer, 50% dim when stale, 3-across series + sideways
/// people closed/open wide, and 4-across series + 4-across people with known-for
/// held tall.
struct SearchResultsBody: View {
    let search: SearchState
    let desktopLayout: Bool
    let onOpenSeries: (Int, String, String, String) -> Void
    let onRetry: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                if let failed = search.failedQuery {
                    errorLine(query: failed)
                }

                if isQueryEmpty {
                    recentSection
                } else if search.isShowingGhosts {
                    ghostResults
                } else if let results = search.results {
                    if let status = results.status, !status.isEmpty, results.series.isEmpty, results.people.isEmpty {
                        emptyLine(status)
                    } else {
                        resultsBlocks(results)
                            .opacity(search.isStale ? 0.5 : 1)
                            .animation(.easeOut(duration: 0.18), value: search.isStale)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, Spacing.s16 + Spacing.s4)
            .padding(.horizontal, Spacing.s16)
            .padding(.bottom, Spacing.s24)
        }
        .scrollIndicators(.hidden)
        .scrollDismissesKeyboard(.immediately)
        .scrollBounceBehavior(.basedOnSize)
        .frame(maxHeight: expandsToFill ? .infinity : nil)
        .fixedSize(horizontal: false, vertical: !expandsToFill)
    }

    private var isQueryEmpty: Bool {
        search.query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    /// Ghosts and real results hold full card height (`no-jump rule`); Recent,
    /// Nothing found and Error hug their compact height right above the keyboard.
    private var expandsToFill: Bool {
        if search.isShowingGhosts { return true }
        guard let results = search.results else { return false }
        return !results.series.isEmpty || !results.people.isEmpty
    }

    private var seriesColumns: Int {
        if typeSize.isAccessibilitySize {
            return desktopLayout ? 3 : 2
        }
        return desktopLayout ? 4 : 3
    }

    private var seriesCap: Int {
        desktopLayout ? 8 : 6
    }

    // MARK: - Recent

    private var recentSection: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.searchRecent)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)

            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                ForEach(search.recent) { item in
                    Button {
                        onOpenSeries(item.id, item.title, item.poster, item.year)
                    } label: {
                        HStack(spacing: Spacing.s12) {
                            searchThumb(item.poster)
                                .frame(width: 24, height: 36)
                                .clipShape(RoundedRectangle(cornerRadius: 4))
                                .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(.black.opacity(0.1), lineWidth: 1))
                            Text(item.title)
                                .kitFont(.bodySm, weight: .medium)
                                .foregroundStyle(Color.rkW80)
                                .lineLimit(1)
                        }
                        .padding(.leading, Spacing.s8)
                        .padding(.trailing, Spacing.s16)
                        .frame(height: 48)
                        .background(.black.opacity(0.05), in: RoundedRectangle(cornerRadius: 12))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    // MARK: - Results

    @ViewBuilder
    private func resultsBlocks(_ results: SearchResults) -> some View {
        if results.first == .people {
            if !results.people.isEmpty { peopleSection(results.people) }
            if !results.series.isEmpty { seriesSection(results.series) }
        } else {
            if !results.series.isEmpty { seriesSection(results.series) }
            if !results.people.isEmpty { peopleSection(results.people) }
        }
    }

    private func seriesSection(_ items: [SearchResults.SeriesResult]) -> some View {
        let shown = Array(items.prefix(seriesCap))
        let spacing = desktopLayout ? Spacing.s16 : Spacing.s12
        let columns = Array(repeating: GridItem(.flexible(), spacing: spacing, alignment: .top), count: seriesColumns)
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.searchSeries)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)

            LazyVGrid(columns: columns, alignment: .leading, spacing: Spacing.s24) {
                ForEach(shown) { item in
                    Button {
                        onOpenSeries(item.id, item.title, item.poster, item.year)
                    } label: {
                        SearchSeriesCell(item: item)
                    }
                    .buttonStyle(TileButton())
                }
            }
        }
    }

    private func peopleSection(_ items: [SearchResults.PersonResult]) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.searchPeople)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)

            if desktopLayout {
                let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s16, alignment: .top), count: 4)
                LazyVGrid(columns: columns, alignment: .center, spacing: Spacing.s24) {
                    ForEach(items) { person in
                        SearchPersonCell(person: person, desktop: true)
                    }
                }
            } else {
                ScrollView(.horizontal) {
                    HStack(alignment: .top, spacing: Spacing.s12) {
                        ForEach(items) { person in
                            SearchPersonCell(person: person, desktop: false)
                                .frame(width: 96)
                        }
                    }
                    .padding(.horizontal, Spacing.s16)
                }
                .scrollIndicators(.hidden)
                .padding(.horizontal, -Spacing.s16)
            }
        }
    }

    // MARK: - Static Ghosts (no shimmer, per GhostResults.tsx)

    private var ghostResults: some View {
        let spacing = desktopLayout ? Spacing.s16 : Spacing.s12
        let columns = Array(repeating: GridItem(.flexible(), spacing: spacing, alignment: .top), count: seriesColumns)
        return VStack(alignment: .leading, spacing: Spacing.s24) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(.searchSeries)
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .foregroundStyle(Color.rkW64)
                LazyVGrid(columns: columns, spacing: Spacing.s24) {
                    ForEach(0..<seriesCap, id: \.self) { _ in
                        VStack(alignment: .leading, spacing: Spacing.s8) {
                            RoundedRectangle(cornerRadius: 8)
                                .fill(.black.opacity(0.05))
                                .aspectRatio(2 / 3, contentMode: .fit)
                            RoundedRectangle(cornerRadius: 4)
                                .fill(.black.opacity(0.07))
                                .frame(height: 14)
                                .padding(.trailing, Spacing.s16)
                            RoundedRectangle(cornerRadius: 4)
                                .fill(.black.opacity(0.05))
                                .frame(width: 48, height: 12)
                        }
                    }
                }
            }

            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(.searchPeople)
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .foregroundStyle(Color.rkW64)
                HStack(spacing: Spacing.s12) {
                    ForEach(0..<4, id: \.self) { _ in
                        VStack(spacing: Spacing.s8) {
                            Circle()
                                .fill(.black.opacity(0.05))
                                .frame(width: desktopLayout ? 72 : 64, height: desktopLayout ? 72 : 64)
                            RoundedRectangle(cornerRadius: 4)
                                .fill(.black.opacity(0.07))
                                .frame(width: 68, height: 13)
                        }
                        .frame(maxWidth: .infinity)
                    }
                }
            }
        }
        .accessibilityHidden(true)
    }

    // MARK: - Status lines

    private func emptyLine(_ status: String) -> some View {
        HStack(alignment: .top, spacing: Spacing.s12 - Spacing.s2) {
            GlyphIcon(systemName: "magnifyingglass", size: 15, textStyle: .subheadline)
                .foregroundStyle(Color.rkW64)
                .padding(.top, Spacing.s4)
                .accessibilityHidden(true)
            Text(status)
                .kitFont(.bodySm)
                .foregroundStyle(Color.rkW64)
                .lineLimit(3)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func errorLine(query: String) -> some View {
        HStack(alignment: .top, spacing: Spacing.s12 - Spacing.s2) {
            GlyphIcon(systemName: "exclamationmark.circle", size: 15, textStyle: .subheadline)
                .foregroundStyle(Color.rkW64)
                .padding(.top, Spacing.s4)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: Spacing.s6) {
                Text(String(localized: .searchFailed(query)))
                    .kitFont(.bodySm)
                    .foregroundStyle(Color.rkW64)
                    .lineLimit(3)
                    .fixedSize(horizontal: false, vertical: true)
                Button(action: onRetry) {
                    Text(.tryAgain)
                        .kitFont(.bodySm, weight: .medium)
                        .underline()
                        .foregroundStyle(Color.rkText)
                }
                .buttonStyle(.plain)
            }
        }
    }

    @ViewBuilder
    private func searchThumb(_ url: String) -> some View {
        if url.isEmpty {
            ZStack {
                Color.black.opacity(0.05)
                GlyphIcon(glyph: .tv16)
                    .foregroundStyle(Color.rkW64)
            }
        } else {
            Picture(url, .poster)
        }
    }
}

private struct SearchSeriesCell: View {
    let item: SearchResults.SeriesResult

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Group {
                if item.poster.isEmpty {
                    ZStack {
                        Color.black.opacity(0.05)
                        GlyphIcon(glyph: .tv16)
                            .foregroundStyle(Color.rkW64)
                    }
                } else {
                    Picture(item.poster, .poster, title: item.title)
                }
            }
            .aspectRatio(2 / 3, contentMode: .fit)
            .clipShape(RoundedRectangle(cornerRadius: 8))
            .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(.black.opacity(0.1), lineWidth: 1))

            Text(item.title)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(Color.rkText)
                .lineLimit(1)
                .padding(.top, Spacing.s12)

            HStack(spacing: Spacing.iconGap) {
                GlyphIcon(glyph: .calendar13, textStyle: .footnote)
                    .accessibilityHidden(true)
                Text(item.year.isEmpty ? String(localized: .searchTBA) : item.year)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .lineLimit(1)
            }
            .foregroundStyle(Color.rkW64)
            .padding(.top, Spacing.s4)
        }
        .accessibilityElement(children: .combine)
    }
}

private struct SearchPersonCell: View {
    let person: SearchResults.PersonResult
    let desktop: Bool

    var body: some View {
        let avatarSize: CGFloat = desktop ? 72 : 64
        VStack(spacing: 0) {
            Group {
                if person.image.isEmpty {
                    ZStack {
                        Circle().fill(.black.opacity(0.06))
                        GlyphIcon(glyph: .user13)
                            .foregroundStyle(Color.rkW64)
                    }
                } else {
                    Picture(person.image, .face)
                }
            }
            .frame(width: avatarSize, height: avatarSize)
            .clipShape(Circle())
            .overlay(Circle().strokeBorder(.black.opacity(0.1), lineWidth: 1))

            Text(person.name)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(Color.rkText)
                .multilineTextAlignment(.center)
                .lineLimit(desktop ? 1 : 2)
                .padding(.top, Spacing.s12)

            if !person.role.isEmpty {
                HStack(spacing: Spacing.iconGap) {
                    GlyphIcon(glyph: .user13, textStyle: .footnote)
                        .accessibilityHidden(true)
                    Text(person.role)
                        .kitFont(.meta)
                        .lineLimit(1)
                }
                .foregroundStyle(Color.rkW64)
                .padding(.top, Spacing.s4)
            }

            if desktop && !person.knownFor.isEmpty {
                HStack(spacing: Spacing.iconGap) {
                    GlyphIcon(glyph: .variantFilmStrip14, textStyle: .footnote)
                        .accessibilityHidden(true)
                    Text(person.knownFor)
                        .kitFont(.meta)
                        .lineLimit(1)
                }
                .foregroundStyle(Color.rkW64)
                .padding(.top, Spacing.s4)
            }
        }
        .padding(.vertical, Spacing.s4)
        .accessibilityElement(children: .combine)
    }
}
