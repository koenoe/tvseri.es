import Core
import SwiftUI

/// The scrollable results/recent/ghost/status content inside `SearchOverlay`
/// (`Search-redesign.dc.html`): uses the white Remote palette (`rk-*`),
/// static ghosts with no shimmer, 50% dim when stale, 3-across series + sideways
/// people closed/open wide, and 4-across series + 4-across people with known-for
/// held tall.
struct SearchResultsBody: View {
    let session: SearchSession
    let desktopLayout: Bool
    let onOpen: (SearchTarget) -> Void
    let onRetry: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.signInActions) private var signInActions

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                if let failed = session.failedQuery {
                    errorLine(query: failed)
                        .staleDim(session.isStale)
                } else if session.asksSignIn {
                    signInLine
                } else if session.showsRecents {
                    recentSection
                } else if session.isShowingGhosts {
                    ghostResults
                } else if let results = session.results {
                    if let status = results.status, !status.isEmpty,
                       results.series.isEmpty, results.people.isEmpty, session.members.isEmpty {
                        emptyLine(status)
                            .staleDim(session.isStale)
                    } else {
                        resultsBlocks(results)
                            .staleDim(session.isStale)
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
        if session.failedQuery != nil { return false }
        if session.isShowingGhosts { return !isHandleQuery }
        guard let results = session.results else { return false }
        return !results.series.isEmpty || !results.people.isEmpty
    }

    private var isHandleQuery: Bool {
        SearchSession.isValidHandleQuery(SearchSession.normalizedKey(session.query))
    }

    /// `watched`: the viewer's watched set, read once per section, not
    /// per tile (`PosterRow`).
    private func isSeriesWatched(_ id: Int, in watched: Set<Int>) -> Bool {
        guard model.phase == .signedIn else { return false }
        if let live = model.seriesStore.existing(id)?.me {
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

    private var seriesGrid: [GridItem] {
        Array(
            repeating: GridItem(.flexible(), spacing: desktopLayout ? Spacing.s16 : Spacing.s12, alignment: .top),
            count: seriesColumns
        )
    }

    private var seriesCap: Int {
        desktopLayout ? 8 : 6
    }

    // MARK: - Recent

    private var recentSection: some View {
        section(.searchRecent) {
            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                ForEach(session.recent) { item in
                    Button {
                        onOpen(.series(id: item.id, title: item.title, poster: item.poster, year: item.year, hasAired: true))
                    } label: {
                        HStack(spacing: Spacing.s12) {
                            SearchPoster(url: item.poster)
                                .frame(width: 24, height: 36)
                                .clipShape(RoundedRectangle(cornerRadius: 4))
                                .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(.black.opacity(0.1), lineWidth: 1))
                            Text(item.title)
                                .kitFont(.bodySm, weight: .medium)
                                .foregroundStyle(Color.rkW80)
                                .lineLimit(1)
                        }
                        .searchChip()
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    // MARK: - Results

    @ViewBuilder
    private func resultsBlocks(_ results: SearchResults) -> some View {
        if !session.members.isEmpty {
            membersSection(session.members)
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
        section(.searchMembers) {
            FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                ForEach(items) { member in
                    let isSelf = model.me?.username.caseInsensitiveCompare(member.username) == .orderedSame
                    Button {
                        onOpen(.member(member.username))
                    } label: {
                        memberChipLabel(username: member.username, isSelf: isSelf)
                    }
                    .buttonStyle(.plain)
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
        .searchChip()
    }

    private func seriesSection(_ items: [SearchResults.SeriesResult]) -> some View {
        let shown = Array(items.prefix(seriesCap))
        let watched = model.phase == .signedIn ? model.homeViewer.watchedIds : []
        return section(.searchSeries) {
            LazyVGrid(columns: seriesGrid, alignment: .leading, spacing: Spacing.s24) {
                ForEach(shown) { item in
                    Button {
                        onOpen(.series(item))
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
        section(.searchPeople) {
            peopleLayout {
                ForEach(items) { person in
                    SearchPersonCell(person: person, desktop: desktopLayout) { onOpen(.person(person)) }
                        .frame(width: railCell)
                }
            }
        }
    }

    /// Held tall four across; else a rail out to the card's edges.
    @ViewBuilder
    private func peopleLayout(@ViewBuilder cells: () -> some View) -> some View {
        if desktopLayout {
            LazyVGrid(
                columns: Array(repeating: GridItem(.flexible(), spacing: Spacing.s16, alignment: .top), count: 4),
                alignment: .center,
                spacing: Spacing.s24,
                content: cells
            )
        } else {
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: Spacing.s12, content: cells)
                    .padding(.horizontal, Spacing.s16)
            }
            .scrollIndicators(.hidden)
            .padding(.horizontal, -Spacing.s16)
        }
    }

    private var railCell: CGFloat? { desktopLayout ? nil : 96 }

    /// A block's heading and what it holds.
    private func section(_ title: LocalizedStringResource, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(title)
                .kitFont(.overline)
                .textCase(.uppercase)
                .foregroundStyle(Color.rkW64)
                .accessibilityAddTraits(.isHeader)
            content()
        }
    }

    // MARK: - Static Ghosts (no pulse, as the web's `GhostResults`; SearchSeriesCell & SearchPersonCell geometry)

    private var ghostResults: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            if isHandleQuery {
                ghostSection {
                    FlowLayout(spacing: Spacing.s8, lineSpacing: Spacing.s8) {
                        ForEach([136, 112], id: \.self) { width in
                            Ghost(shape: RoundedRectangle(cornerRadius: 12), fill: .rkLine)
                                .frame(width: CGFloat(width), height: 48)
                        }
                    }
                }
            } else {
                ghostSection {
                    LazyVGrid(columns: seriesGrid, alignment: .leading, spacing: Spacing.s24) {
                        ForEach(0 ..< seriesCap, id: \.self) { _ in
                            VStack(alignment: .leading, spacing: 0) {
                                Ghost(shape: RoundedRectangle(cornerRadius: 10), fill: .rkLine)
                                    .aspectRatio(2 / 3, contentMode: .fit)
                                ghostBar(height: 10)
                                    .padding(.trailing, Spacing.s16)
                                    .padding(.top, Spacing.s12)
                                ghostBar(width: 48, height: 8)
                                    .padding(.top, Spacing.s4)
                            }
                        }
                    }
                }
                ghostSection {
                    peopleLayout {
                        ForEach(0 ..< 4, id: \.self) { _ in
                            personGhostCell
                                .frame(width: railCell)
                        }
                    }
                }
            }
        }
        .accessibilityHidden(true)
    }

    private func ghostSection(@ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            ghostBar(width: 44, height: 8)
            content()
        }
    }

    /// A bar in the middle of its line (the web's `h-[1lh]`).
    private func ghostBar(width: CGFloat? = nil, height: CGFloat, line: CGFloat = 20, alignment: Alignment = .center) -> some View {
        Ghost(shape: Capsule(), fill: .rkLine)
            .frame(width: width, height: height)
            .frame(minHeight: line, alignment: alignment)
    }

    private var personGhostCell: some View {
        let faceSize: CGFloat = desktopLayout ? 72 : 64
        return VStack(spacing: 0) {
            Ghost(shape: Circle(), fill: .rkLine)
                .frame(width: faceSize, height: faceSize)
            // The name's line box (two lines held on a phone card), then
            // the meta lines' 20.
            ghostBar(width: desktopLayout ? 84 : 68, height: 10, line: desktopLayout ? 24 : 48, alignment: .top)
                .padding(.top, Spacing.s12)
            ghostBar(width: 52, height: 8)
                .padding(.top, Spacing.s4)
            if desktopLayout {
                ghostBar(width: 96, height: 8)
                    .padding(.top, Spacing.s4)
            }
        }
    }

    // MARK: - Status lines

    private func emptyLine(_ status: String) -> some View {
        IconLine(.search16, size: 15, font: .bodySm, gap: Spacing.s12 - Spacing.s2, iconStyle: AnyShapeStyle(Color.rkW64)) {
            Text(status)
                .kitFont(.bodySm)
                .foregroundStyle(Color.rkW64)
                .lineLimit(3)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func errorLine(query: String) -> some View {
        actionLine(.warning20, String(localized: .searchFailed(query))) {
            // The one Try again, as a word on the white surface.
            TryAgainButton(.word, pending: false, retry: onRetry)
        }
    }

    private var signInLine: some View {
        actionLine(.user13, String(localized: .searchMembersSignIn)) {
            Button { signInActions.ask() } label: {
                Text(.signIn)
                    .frame(minHeight: 44)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
        }
    }

    /// A sentence and, under it, what to do about it.
    private func actionLine(_ glyph: Glyph, _ line: String, @ViewBuilder action: () -> some View) -> some View {
        IconLine(glyph, size: 15, font: .bodySm, gap: Spacing.s12 - Spacing.s2, iconStyle: AnyShapeStyle(Color.rkW64)) {
            VStack(alignment: .leading, spacing: Spacing.s6) {
                Text(line)
                    .kitFont(.bodySm)
                    .foregroundStyle(Color.rkW64)
                    .lineLimit(3)
                    .fixedSize(horizontal: false, vertical: true)
                action()
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(Color.rkText)
                    .frame(minWidth: 44, alignment: .leading)
            }
        }
    }
}

/// A poster, or the television in its place.
private struct SearchPoster: View {
    let url: String
    var title = ""

    var body: some View {
        if url.isEmpty {
            ZStack {
                Color.black.opacity(0.05)
                GlyphIcon(glyph: .tv16)
                    .foregroundStyle(Color.rkW64)
            }
        } else {
            Picture(url, .poster, title: title)
        }
    }
}

private extension View {
    /// The answers dim while newer ones are on their way.
    func staleDim(_ stale: Bool) -> some View {
        opacity(stale ? 0.5 : 1)
            .animation(.easeOut(duration: 0.18), value: stale)
    }

    /// The 48 pt chip of a recent series and a member.
    func searchChip() -> some View {
        padding(.leading, Spacing.s8)
            .padding(.trailing, Spacing.s16)
            .padding(.vertical, Spacing.s6)
            .frame(minHeight: 48)
            .background(.black.opacity(0.05), in: RoundedRectangle(cornerRadius: 12))
            // The whole chip takes the touch, not only its drawn parts (SE4).
            .contentShape(.rect(cornerRadius: 12))
    }
}

private struct SearchSeriesCell: View {
    let item: SearchResults.SeriesResult
    var watched = false
    var compactBadge = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            SearchPoster(url: item.poster, title: item.title)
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
                IconLine(.calendar13) {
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
    let onOpen: () -> Void

    var body: some View {
        Button(action: onOpen) {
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
                IconLine(.user13) {
                    Text(person.role)
                        .kitFont(.meta)
                        .lineLimit(1)
                }
                .foregroundStyle(Color.rkW64)
                .padding(.top, Spacing.s4)
            }

            if desktop && !person.knownFor.isEmpty {
                IconLine(.star13) {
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
