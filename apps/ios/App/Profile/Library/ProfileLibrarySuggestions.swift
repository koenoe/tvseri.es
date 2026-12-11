import AuthenticationServices
import Core
import SwiftUI

/// An empty shelf's own first step (the web's `ShelfEmpty` and
/// `EmptyPicks`): Watchlist's "Popular this week" with + on each poster,
/// Finished's "Seen any of these?" with the eye, Favourites' finished series
/// (dimmed) with the heart, Watching's Up next pick. Yours only: the API
/// sends no suggestions on a member's shelf.
struct ProfileLibrarySuggestions: View {
    let empty: ProfileLibrary.EmptyState
    /// Watching's pick hero: your Up next, when it has a pick and nothing in progress.
    var upNext: ProfileOverview.UpNext?
    let toast: ToastCenter

    var body: some View {
        switch empty.suggestionsKind {
        case .popular where !empty.suggestions.isEmpty:
            section(
                title: "Popular this week",
                sub: "Series people are starting now. + saves one to your watchlist."
            ) {
                grid(empty.suggestions, action: .watchlist)
            }
        case .seen where !empty.suggestions.isEmpty:
            section(
                title: "Seen any of these?",
                sub: "Popular this week. Each one you mark lands here and stays out of your suggestions."
            ) {
                // One row of the day-0 grid (`SEEN_PICKS`).
                grid(Array(empty.suggestions.prefix(5)), action: .seen)
            }
        case .favourites where !empty.suggestions.isEmpty:
            grid(empty.suggestions, action: .favourite)
                .recordsSnapshotFrame("library-suggestions-favourites")
        case .pickHero:
            if let upNext, upNext.items.isEmpty, !upNext.borrowedPicks.isEmpty {
                ProfileOwnerUpNextSection(upNext: upNext, showsHead: false)
                    .recordsSnapshotFrame("library-suggestions-pick")
            }
        default:
            EmptyView()
        }
    }

    /// The card's line over Favourites' picks (the web swaps it in when there are some).
    static func sub(for empty: ProfileLibrary.EmptyState) -> String {
        if empty.suggestionsKind == .favourites, !empty.suggestions.isEmpty {
            return "Favourites lead your profile. Here are a few series you’ve finished."
        }
        return empty.body
    }

    private func section(title: String, sub: String, @ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            ProfileSectionHead(title: title, size: .side)
            Text(sub)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .padding(.bottom, Spacing.s4)
            content()
        }
        .recordsSnapshotFrame("library-suggestions-\(title)")
    }

    private func grid(_ suggestions: [ProfileLibrary.Suggestion], action: SuggestionTile.Action) -> some View {
        SuggestionGrid(suggestions: suggestions, action: action, toast: toast)
    }
}

/// The empty shelf's poster grid, the shelf's own columns.
private struct SuggestionGrid: View {
    let suggestions: [ProfileLibrary.Suggestion]
    let action: SuggestionTile.Action
    let toast: ToastCenter

    @Environment(\.pose) private var pose
    @Environment(\.librarySidebarBeside) private var sidebarBeside
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let columns = Array(
            repeating: GridItem(.flexible(), spacing: kitWide ? Spacing.s16 : Spacing.s12, alignment: .top),
            count: ProfileLibraryView.columnCount(for: pose, sidebarBeside: sidebarBeside)
        )
        LazyVGrid(columns: columns, spacing: kitWide ? 28 : Spacing.s20) {
            ForEach(suggestions) { suggestion in
                SuggestionTile(suggestion: suggestion, action: action, toast: toast)
            }
        }
    }
}

/// A suggested poster with its one action on it, as the shelf's tiles carry theirs.
private struct SuggestionTile: View {
    enum Action { case watchlist, favourite, seen }

    let suggestion: ProfileLibrary.Suggestion
    let action: Action
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    /// Marked seen here (the web's `SeenPicks` keeps it in the grid, checked).
    @State private var seen = false

    var body: some View {
        let route = SeriesRoute(
            id: suggestion.seriesId,
            source: "profile-library-suggestion",
            color: suggestion.backdropColor
        )
        VStack(alignment: .leading, spacing: 10) {
            ZStack(alignment: .topTrailing) {
                NavigationLink(value: route) {
                    Picture(suggestion.poster, .poster, radius: 10, title: suggestion.title)
                        .aspectRatio(2 / 3, contentMode: .fit)
                        .overlay {
                            RoundedRectangle(cornerRadius: 10)
                                .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                        }
                }
                .buttonStyle(TileButton())
                .seriesZoomSource(route)

                actionButton
                    .padding(Spacing.s8)
            }

            Text(suggestion.title)
                .kitFont(kitWide ? .tileTitle : .meta, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
        }
        // Favourites' picks sit back until pressed (the web's dimmed picks).
        .opacity(action == .favourite && !isOn ? 0.6 : 1)
    }

    private var isOn: Bool {
        switch action {
        case .watchlist: model.listState(.watchlist, seriesID: suggestion.seriesId, fallback: suggestion.onWatchlist).isOn ?? false
        case .favourite: model.listState(.favorites, seriesID: suggestion.seriesId, fallback: suggestion.inFavourites).isOn ?? false
        case .seen: seen
        }
    }

    @ViewBuilder
    private var actionButton: some View {
        let title = suggestion.title
        switch action {
        case .watchlist:
            CircleActionButton(
                glyph: .bookmark20,
                activeGlyph: .bookmarkFilled24,
                isActive: isOn,
                accessibilityLabel: isOn ? "Remove \(title) from watchlist" : "Add \(title) to watchlist"
            ) {
                model.press(.watchlist, seriesID: suggestion.seriesId, fallback: suggestion.onWatchlist, toast: toast, signIn: webAuthenticationSession)
            }
        case .favourite:
            CircleActionButton(
                glyph: .heart16,
                activeGlyph: .check16,
                isActive: isOn,
                accessibilityLabel: isOn ? "\(title) is in my favourites" : "Add \(title) to my favourites"
            ) {
                model.press(.favorites, seriesID: suggestion.seriesId, fallback: suggestion.inFavourites, toast: toast, signIn: webAuthenticationSession)
            }
        case .seen:
            CircleActionButton(
                glyph: .eye16,
                activeGlyph: .check16,
                isActive: seen,
                isDisabled: seen,
                accessibilityLabel: seen ? "\(title) marked as seen" : "Mark \(title) as seen"
            ) {
                markSeen()
            }
        }
    }

    /// Every aired episode watched, with no date (the web's `markSeen`), with Undo.
    private func markSeen() {
        guard model.phase == .signedIn else {
            Task { await model.signIn(with: webAuthenticationSession) }
            return
        }
        switch SeriesAction.markUnstartedSeries.plan() {
        case let .blocked(message):
            toast.show(message)
        case let .run(plan):
            let marks = model.marks(suggestion.seriesId)
            Task {
                if await marks.press(plan, toast: toast) { seen = true }
            }
        case .nothing:
            break
        }
    }
}
