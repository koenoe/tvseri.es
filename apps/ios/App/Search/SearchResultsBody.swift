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
    var onOpenYou: () -> Void = {}
    var onOpenMember: (String) -> Void = { _ in }
    var onOpenPerson: (PersonRoute) -> Void = { _ in }
    let onOpenSeries: (Int, String, String, String, Bool) -> Void
    let onRetry: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                if let failed = search.failedQuery {
                    errorLine(query: failed)
                        .opacity(search.isStale ? 0.5 : 1)
                        .animation(.easeOut(duration: 0.18), value: search.isStale)
                } else if search.showsRecents {
                    recentSection
                } else if search.isShowingGhosts {
                    ghostResults
                } else if let results = search.results {
                    if let status = results.status, !status.isEmpty,
                       results.series.isEmpty, results.people.isEmpty, search.members.isEmpty {
                        emptyLine(status)
                            .opacity(search.isStale ? 0.5 : 1)
                            .animation(.easeOut(duration: 0.18), value: search.isStale)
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

    /// Ghosts and real results hold full card height (`no-jump rule`); Recent,
    /// handle member chips, Nothing found and Error hug their compact height
    /// right above the keyboard.
    private var expandsToFill: Bool {
        if search.failedQuery != nil { return false }
        if search.isShowingGhosts { return !isHandleQuery }
        guard let results = search.results else { return false }
        return !results.series.isEmpty || !results.people.isEmpty
    }

    private var isHandleQuery: Bool {
        SearchSession.isValidHandleQuery(SearchSession.normalizedKey(search.query))
    }

    /// `watched`: the viewer's watched set, read once per section, not
    /// per tile (`PosterRow`).
    private func isSeriesWatched(_ id: Int, in watched: Set<Int>) -> Bool {
        guard model.phase == .signedIn else { return false }
        if let live = model.seriesStore.entry(id).me {
            return live.allWatched
        }
        return watched.contains(id)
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
                        onOpenSeries(item.id, item.title, item.poster, item.year, true)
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
                        .padding(.vertical, Spacing.s6)
                        .frame(minHeight: 48)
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
        if !search.members.isEmpty {
            membersSection(search.members)
        }
        if results.first == .people {
            if !results.people.isEmpty { peopleSection(results.people) }
            if !results.series.isEmpty { seriesSection(results.series) }
        } else {
            if !results.series.isEmpty { seriesSection(results.series) }
            if !results.people.isEmpty { peopleSection(results.people) }
        }
    }

    private func membersSection(_ items: [SearchMe.MemberResult]) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.searchMembers)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)

            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                ForEach(items) { member in
                    let isSelf = model.me?.username.caseInsensitiveCompare(member.username) == .orderedSame
                    if isSelf {
                        Button(action: onOpenYou) {
                            memberChipLabel(username: member.username, isSelf: true)
                        }
                        .buttonStyle(.plain)
                    } else {
                        Button {
                            onOpenMember(member.username)
                        } label: {
                            memberChipLabel(username: member.username, isSelf: false)
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private func memberChipLabel(username: String, isSelf: Bool) -> some View {
        HStack(spacing: Spacing.s8) {
            ZStack {
                Circle().fill(Color.rkLine)
                GlyphIcon(glyph: .user13, size: 16, textStyle: .subheadline)
                    .foregroundStyle(Color.rkW64)
            }
            .frame(width: 32, height: 32)

            HStack(spacing: Spacing.s6) {
                // `RecentOption`'s label: body-sm 500 at rk-w80.
                Text("@\(username)")
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(Color.rkW80)
                    .lineLimit(1)
                if isSelf {
                    Text(.searchSelfBadge)
                        .kitFont(.caption, weight: .medium)
                        .foregroundStyle(Color.rkW64)
                        .padding(.horizontal, Spacing.s6)
                        .padding(.vertical, Spacing.s2)
                        .frame(minHeight: 18)
                        .background(Color.rkLine, in: .capsule)
                }
            }
        }
        .padding(.leading, Spacing.s8)
        .padding(.trailing, Spacing.s16)
        .padding(.vertical, Spacing.s6)
        .frame(minHeight: 48)
        .background(.black.opacity(0.05), in: RoundedRectangle(cornerRadius: 12))
        // The whole 48 pt chip takes the touch, not only its drawn parts (SE4).
        .contentShape(.rect(cornerRadius: 12))
    }

    private func seriesSection(_ items: [SearchResults.SeriesResult]) -> some View {
        let shown = Array(items.prefix(seriesCap))
        let spacing = desktopLayout ? Spacing.s16 : Spacing.s12
        let columns = Array(repeating: GridItem(.flexible(), spacing: spacing, alignment: .top), count: seriesColumns)
        let watched = model.phase == .signedIn ? model.homeViewer.watchedIds : []
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.searchSeries)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)

            LazyVGrid(columns: columns, alignment: .leading, spacing: Spacing.s24) {
                ForEach(shown) { item in
                    Button {
                        onOpenSeries(item.id, item.title, item.poster, item.year, item.inferredHasAired())
                    } label: {
                        SearchSeriesCell(
                            item: item,
                            watched: isSeriesWatched(item.id, in: watched),
                            compactBadge: !desktopLayout
                        )
                    }
                    .buttonStyle(TileButton())
                    .seriesContextMenu(
                        SeriesMenuTile(id: item.id, title: item.title, poster: item.poster, hasAired: item.inferredHasAired()),
                        on: .searchCell,
                        in: RoundedRectangle(cornerRadius: 10)
                    )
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
                        SearchPersonCell(person: person, desktop: true, onOpen: onOpenPerson)
                    }
                }
            } else {
                ScrollView(.horizontal) {
                    HStack(alignment: .top, spacing: Spacing.s12) {
                        ForEach(items) { person in
                            SearchPersonCell(person: person, desktop: false, onOpen: onOpenPerson)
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

    // MARK: - Static Ghosts (no pulse, as the web's `GhostResults`; SearchSeriesCell & SearchPersonCell geometry)

    @ViewBuilder
    private var ghostResults: some View {
        let spacing = desktopLayout ? Spacing.s16 : Spacing.s12
        let columns = Array(repeating: GridItem(.flexible(), spacing: spacing, alignment: .top), count: seriesColumns)
        if isHandleQuery {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Ghost(shape: Capsule(), fill: .rkLine)
                    .frame(width: 44, height: 8)
                    // The overline's 20 line (`h-[1lh]`).
                    .frame(minHeight: 20, alignment: .leading)
                FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                    ForEach([136, 112], id: \.self) { width in
                        Ghost(shape: RoundedRectangle(cornerRadius: 12), fill: .rkLine)
                            .frame(width: CGFloat(width), height: 48)
                    }
                }
            }
            .accessibilityHidden(true)
        } else {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Ghost(shape: Capsule(), fill: .rkLine)
                        .frame(width: 44, height: 8)
                        .frame(minHeight: 20, alignment: .leading)
                    LazyVGrid(columns: columns, spacing: Spacing.s24) {
                        ForEach(0..<seriesCap, id: \.self) { _ in
                            VStack(alignment: .leading, spacing: 0) {
                                Ghost(shape: RoundedRectangle(cornerRadius: 10), fill: .rkLine)
                                    .aspectRatio(2 / 3, contentMode: .fit)
                                Ghost(shape: Capsule(), fill: .rkLine)
                                    .frame(height: 10)
                                    .frame(maxWidth: .infinity, minHeight: 20, alignment: .leading)
                                    .padding(.trailing, Spacing.s16)
                                    .padding(.top, Spacing.s12)
                                Ghost(shape: Capsule(), fill: .rkLine)
                                    .frame(width: 48, height: 8)
                                    .frame(minHeight: 20, alignment: .leading)
                                    .padding(.top, Spacing.s4)
                            }
                        }
                    }
                }

                VStack(alignment: .leading, spacing: Spacing.s12) {
                    Ghost(shape: Capsule(), fill: .rkLine)
                        .frame(width: 44, height: 8)
                        .frame(minHeight: 20, alignment: .leading)
                    if desktopLayout {
                        let personCols = Array(repeating: GridItem(.flexible(), spacing: Spacing.s16, alignment: .top), count: 4)
                        LazyVGrid(columns: personCols, alignment: .center, spacing: Spacing.s24) {
                            ForEach(0..<4, id: \.self) { _ in
                                personGhostCell(desktop: true)
                            }
                        }
                    } else {
                        ScrollView(.horizontal) {
                            HStack(alignment: .top, spacing: Spacing.s12) {
                                ForEach(0..<4, id: \.self) { _ in
                                    personGhostCell(desktop: false)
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
            .accessibilityHidden(true)
        }
    }

    private func personGhostCell(desktop: Bool) -> some View {
        let faceSize: CGFloat = desktop ? 72 : 64
        return VStack(spacing: 0) {
            Ghost(shape: Circle(), fill: .rkLine)
                .frame(width: faceSize, height: faceSize)
            // The name's line box (two lines held on a phone card), then
            // the meta lines' 20.
            Ghost(shape: Capsule(), fill: .rkLine)
                .frame(width: desktop ? 84 : 68, height: 10)
                .frame(minHeight: desktop ? 24 : 48, alignment: .top)
                .padding(.top, Spacing.s12)
            Ghost(shape: Capsule(), fill: .rkLine)
                .frame(width: 52, height: 8)
                .frame(minHeight: 20)
                .padding(.top, Spacing.s4)
            if desktop {
                Ghost(shape: Capsule(), fill: .rkLine)
                    .frame(width: 96, height: 8)
                    .frame(minHeight: 20)
                    .padding(.top, Spacing.s4)
            }
        }
    }

    // MARK: - Status lines

    private func emptyLine(_ status: String) -> some View {
        HStack(alignment: .top, spacing: Spacing.s12 - Spacing.s2) {
            GlyphIcon(glyph: .search16, size: 15, textStyle: .subheadline)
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
            GlyphIcon(glyph: .warning20, size: 15, textStyle: .subheadline)
                .foregroundStyle(Color.rkW64)
                .padding(.top, Spacing.s4)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: Spacing.s6) {
                Text(String(localized: .searchFailed(query)))
                    .kitFont(.bodySm)
                    .foregroundStyle(Color.rkW64)
                    .lineLimit(3)
                    .fixedSize(horizontal: false, vertical: true)
                // The one Try again, as a word on the white surface.
                TryAgainButton(.word, retry: onRetry)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(Color.rkText)
                    .frame(minWidth: 44, alignment: .leading)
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
    var watched = false
    var compactBadge = false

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
            .overlay(alignment: .topLeading) {
                if watched {
                    WatchedBadge(compact: compactBadge)
                        .padding(Spacing.s6)
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 10))
            .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(.black.opacity(0.1), lineWidth: 1))

            // `PosterCaption`'s title: tile-title 14/20 600.
            Text(item.title)
                .kitFont(.tileTitle)
                .foregroundStyle(Color.rkText)
                .lineLimit(1)
                .padding(.top, Spacing.s12)

            if !item.year.isEmpty {
                HStack(spacing: Spacing.iconGap) {
                    GlyphIcon(glyph: .calendar13, textStyle: .footnote)
                        .accessibilityHidden(true)
                    Text(item.year)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .lineLimit(1)
                }
                .foregroundStyle(Color.rkW64)
                .padding(.top, Spacing.s4)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

private struct SearchPersonCell: View {
    let person: SearchResults.PersonResult
    let desktop: Bool
    let onOpen: (PersonRoute) -> Void

    var body: some View {
        Button {
            onOpen(PersonRoute(id: person.id, name: person.name))
        } label: {
            cell.contentShape(.rect)
        }
        .buttonStyle(TileButton())
    }

    @ViewBuilder private var cell: some View {
        let avatarSize: CGFloat = desktop ? 72 : 64
        VStack(spacing: 0) {
            ZStack {
                Circle().fill(Color(.sRGB, white: 0.14, opacity: 1))
                GlyphIcon(glyph: .user13)
                    .foregroundStyle(.white.opacity(0.55))
                if !person.image.isEmpty {
                    Picture(person.image, .face)
                }
            }
            .frame(width: avatarSize, height: avatarSize)
            .clipShape(Circle())
            .overlay(Circle().strokeBorder(.black.opacity(0.1), lineWidth: 1))

            // On a phone card two lines always held (`max-md:min-h-12`).
            Text(person.name)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(Color.rkText)
                .multilineTextAlignment(.center)
                .lineLimit(desktop ? 1 : 2, reservesSpace: !desktop)
                .fixedSize(horizontal: false, vertical: true)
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
                    GlyphIcon(glyph: .star13, textStyle: .footnote)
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
