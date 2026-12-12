import SwiftUI

#if DEBUG
/// Debug's start (`LaunchOptions.openSeries`) pushes a series, for
/// screenshots and snapshots: once, on Home's path as a tile's push, so
/// what the page pushes next stacks above it.
struct OpenSeriesAtLaunch: ViewModifier {
    @Environment(\.launchOptions) private var launchOptions
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?
    @State private var opened: Int?

    func body(content: Content) -> some View {
        content
            .task(id: launchOptions) {
                guard let id = launchOptions.openSeries, id != opened else { return }
                opened = id
                navigator?.open(SeriesRoute(id: id, zoom: false))
            }
    }
}
#endif
