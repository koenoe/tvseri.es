import Core
import SwiftUI

/// The Discover tab's root: the hub in its navigation stack, which pushes
/// landings, their kinds' indexes and series pages. The chosen lens lives
/// here, above every pose, so folding or turning keeps it. Nothing sits top
/// right.
struct DiscoverRoot: View {
    private let externalPath: Binding<NavigationPath>?
    @State private var localPath = NavigationPath()
    @State private var lens: LandingKind?
    @State private var navigator = DiscoverNavigator()

    /// - Parameter lens: the lens shown first; `nil` is the answer's first.
    init(path: Binding<NavigationPath>? = nil, lens: LandingKind? = nil) {
        self.externalPath = path
        _lens = State(initialValue: lens)
    }

    var body: some View {
        let binding = externalPath ?? $localPath
        NavigationStack(path: binding) {
            DiscoverScreen(lens: $lens)
                // For VoiceOver and the app switcher; the page draws its own.
                .navigationTitle(Text(.tabDiscover))
                .toolbarTitleDisplayMode(.inline)
                .toolbar(removing: .title)
                .navigationDestination(for: DiscoverRoute.self) { route in
                    switch route {
                    case let .landing(kind, slug):
                        LandingScreen(kind: kind, slug: slug)
                    case let .index(kind):
                        LandingIndexScreen(kind: kind)
                    }
                }
                .seriesNavigation()
                .memberNavigation(path: binding)
        }
        .environment(navigator)
        .onAppear { navigator.attach(binding) }
        .ignoresSafeArea(.keyboard)
    }
}
