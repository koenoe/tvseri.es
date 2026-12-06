import SwiftUI

/// The Home tab's root: Home in its navigation stack, which pushes series
/// pages, with the Search and Account pair in the bar.
struct HomeRoot: View {
    @Binding var sheet: ShellSheet?
    let transitions: Namespace.ID

    var body: some View {
        NavigationStack {
            HomeScreen()
                // For VoiceOver and the app switcher; Home draws no title,
                // the Spotlight owns its top (as the web's).
                .navigationTitle(Text(.tabHome))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .toolbar { RootToolbar(sheet: $sheet, transitions: transitions) }
                .seriesNavigation()
        }
    }
}
