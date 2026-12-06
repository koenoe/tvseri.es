import SwiftUI

/// Search: the web's overlay as a large white sheet zooming out of its
/// circle, the field focused with the keyboard up. Its results (recent
/// searches, series, people) arrive with the search endpoint in the next
/// slice; until then the sheet is the container only.
struct SearchSheet: View {
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    @State private var isSearching = true

    var body: some View {
        NavigationStack {
            Color.white
                .ignoresSafeArea()
                .navigationTitle(Text(.search))
                .toolbarTitleDisplayMode(.inline)
                .searchable(text: $query, isPresented: $isSearching, placement: .navigationBarDrawer(displayMode: .always), prompt: Text(.searchPrompt))
                // The title stays while the field is focused, as the board.
                .searchPresentationToolbarBehavior(.avoidHidingContent)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button(role: .close) { dismiss() }
                    }
                }
        }
        // The web's remote surface: white, with the sheet's own chrome drawn
        // dark on it, in ink rather than the app's white tint (which would
        // draw Close white on white). The keyboard follows the light scheme;
        // the board's dark keyboard is for the Search slice to settle.
        .environment(\.colorScheme, .light)
        .tint(Color(.ink))
        // A sheet with only Close keeps its bar inside the white sheet; in
        // the Duo's vertical bar the light Close drew blank on the dark edge.
        .toolbarVerticalBehavior(.disabled)
        .presentationBackground(.white)
        .presentationDragIndicator(.visible)
    }
}
