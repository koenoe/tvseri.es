import SwiftUI

/// The Home tab's root: Home in its navigation stack, which pushes series
/// pages. Nothing sits top right: the Spotlight's art owns the first screen.
struct HomeRoot: View {
    var body: some View {
        NavigationStack {
            HomeScreen()
                // For VoiceOver and the app switcher; Home draws no title,
                // the Spotlight owns its top (as the web's).
                .navigationTitle(Text(.tabHome))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .seriesNavigation()
        }
    }
}
