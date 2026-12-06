import Core
import SwiftUI

/// The search tab: tapping its circle turns it into the field (iOS 26's
/// `Tab(role: .search)` with the TabView's `searchable`), and the results
/// live in this tab's own stack, so a result pushes its series here and Back
/// returns to the results (Menu · top-right per screen). Works signed out,
/// as the web's search.
struct SearchRoot: View {
    let query: String

    var body: some View {
        NavigationStack {
            SearchScreen(query: query)
                .navigationTitle(Text(.search))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .seriesNavigation()
        }
    }
}

/// What a query found: the server's status line, the series as a poster
/// grid and the people as rows, the best match's block first, as the web's
/// overlay.
private struct SearchScreen: View {
    let query: String

    @Environment(AppModel.self) private var model
    @State private var results: SearchResults?
    @State private var pose = Pose.closed

    var body: some View {
        ScrollView {
            if let results, !trimmed.isEmpty {
                SearchResultsView(results: results)
                    .padding(.horizontal, Spacing.page)
                    .padding(.vertical, Spacing.s24)
            }
        }
        .scrollDismissesKeyboard(.immediately)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.ground).ignoresSafeArea())
        .onGeometryChange(for: CGSize.self) { $0.size } action: { pose = Pose($0) }
        .environment(\.pose, pose)
        .task(id: trimmed) {
            guard !trimmed.isEmpty else {
                results = nil
                return
            }
            // A pause between keystrokes before asking, as the web's overlay.
            try? await Task.sleep(for: .milliseconds(250))
            guard !Task.isCancelled, let found = try? await model.search(trimmed) else { return }
            results = found
        }
    }

    private var trimmed: String {
        query.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
