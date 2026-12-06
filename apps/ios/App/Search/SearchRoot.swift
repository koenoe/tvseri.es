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
