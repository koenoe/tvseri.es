import Core
import SwiftUI

/// The screen under the field: recent searches when it's empty, ghosts
/// while a query is out, then the results or the web's status line.
struct SearchScreen: View {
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
