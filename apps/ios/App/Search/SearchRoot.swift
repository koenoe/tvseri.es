import Core
import SwiftUI

/// The search tab (Search board, 6 Dec): its circle at the end of the tab
/// bar shows the Search screen, the web's white panel with its rows and
/// copy. The field belongs to this tab alone: with the vertical bar (closed,
/// open wide) it sits under the title, as the board; held tall the system
/// places it at the foot. The keyboard stays dark. A result pushes its
/// series onto this tab's stack; Back returns with the query kept.
struct SearchRoot: View {
    @Binding var query: String

    @Environment(\.toolbarVerticalEdge) private var verticalEdge

    var body: some View {
        if verticalEdge == nil {
            // Held tall: the system's field at the foot, where the tab bar
            // was (the search tab's morph), right above the keyboard.
            stack
                .searchable(text: $query, placement: .toolbar, prompt: Text(.searchPrompt))
        } else {
            // With the vertical bar: the board's own field in the panel.
            stack
        }
    }

    private var stack: some View {
        NavigationStack {
            SearchScreen(query: query)
                .safeAreaBar(edge: .top) {
                    if verticalEdge != nil {
                        SearchField(text: $query)
                    }
                }
                .navigationTitle(Text(.search))
                .toolbarTitleDisplayMode(.inline)
                .toolbar {
                    if verticalEdge == nil {
                        DefaultToolbarItem(kind: .search, placement: .bottomBar)
                    }
                    // Centred over the panel, dark on white, as the board.
                    ToolbarItem(placement: .principal) {
                        Text(.search)
                            .font(.headline)
                            .foregroundStyle(.black)
                    }
                }
                .seriesNavigation()
        }
    }
}

/// The screen under the field: recent searches when it's empty, ghosts
/// while a query is out, then the results or the web's status line.
private struct SearchScreen: View {
    let query: String

    @Environment(AppModel.self) private var model
    @State private var state = SearchState.idle
    @Environment(\.kitWide) private var wide
    @State private var recents = RecentSearches()

    var body: some View {
        ScrollView {
            content
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Spacing.s24)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollDismissesKeyboard(.immediately)
        // The white panel stops at the vertical bar, which keeps the dark
        // ground under its glass (Search board); top and foot run edge to edge.
        .background(Color.white.ignoresSafeArea(edges: .vertical))
        .background(Color(.ground).ignoresSafeArea())
        // Columns follow the window's width (the web's 768 step), never the
        // screen's shape: the keyboard makes it wider than tall.
        .environment(\.pose, wide ? .wide : .closed)
        .environment(recents)
        .task(id: trimmed) { await search() }
    }

    @ViewBuilder private var content: some View {
        switch state {
        case .idle:
            if !recents.items.isEmpty {
                RecentSearchesView()
            }
        case .loading:
            SearchGhosts()
                .transition(.opacity)
        case let .results(results):
            SearchResultsView(results: results)
        case let .failed(query):
            SearchFailed(query: query) { Task { await search() } }
        }
    }

    private var trimmed: String {
        query.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func search() async {
        guard !trimmed.isEmpty else {
            state = .idle
            return
        }
        // A pause between keystrokes before asking, as the web's overlay;
        // the ghosts show only before a first answer.
        try? await Task.sleep(for: .milliseconds(250))
        guard !Task.isCancelled else { return }
        if case .results = state {} else { state = .loading }
        do {
            let results = try await model.search(trimmed)
            guard !Task.isCancelled else { return }
            state = .results(results)
        } catch {
            guard !Task.isCancelled else { return }
            state = .failed(trimmed)
        }
    }
}

private enum SearchState {
    case idle, loading
    case results(SearchResults)
    case failed(String)
}

/// "Search didn't load for “…”" with Try again, the web's failed line.
private struct SearchFailed: View {
    let query: String
    let retry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(.searchFailed(query))
                .kitFont(.bodySm)
                .foregroundStyle(Color.rkW64)
            Button(action: retry) {
                Text(.tryAgain)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(Color.rkText)
                    .frame(minHeight: 44)
            }
            .buttonStyle(.plain)
        }
        .padding(.vertical, Spacing.s24)
    }
}

/// While a query is out: an overline and six poster ghosts with their two
/// lines, three across, static (no shimmer), as the web's.
private struct SearchGhosts: View {
    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Capsule().fill(Color.rkLine).frame(width: 44, height: 8).frame(height: 20)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12, alignment: .top), count: 3), alignment: .leading, spacing: 24) {
                ForEach(0..<6, id: \.self) { _ in
                    VStack(alignment: .leading, spacing: 10) {
                        RoundedRectangle(cornerRadius: 10).fill(Color.rkLine).aspectRatio(2 / 3, contentMode: .fit)
                        VStack(alignment: .leading, spacing: 12) {
                            Capsule().fill(Color.rkLine).frame(height: 10).padding(.trailing, 20)
                            Capsule().fill(Color.rkLine).frame(width: 40, height: 8)
                        }
                        .padding(.vertical, 5)
                    }
                }
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
