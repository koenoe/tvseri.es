import Core
import SwiftUI

#if DEBUG
/// Debug's start (`LaunchOptions`) pushes a series or Settings, for
/// screenshots and snapshots: once, on Home's path as a tile's push, so
/// what the page pushes next stacks above it.
struct OpenAtLaunch: ViewModifier {
    @Environment(\.launchOptions) private var launchOptions
    @Environment(DiscoverNavigator.self) private var navigator: DiscoverNavigator?
    @Environment(\.askShell) private var askShell
    @State private var opened: Int?

    func body(content: Content) -> some View {
        content
            .task {
                switch launchOptions.openSettings {
                case nil: break
                case "list"?: askShell(.settings())
                case let place?:
                    if let section = SettingsSection(rawValue: place) { askShell(.settings(section)) } else { askShell(.connectedApp(place)) }
                }
            }
            .task(id: launchOptions) {
                guard let id = launchOptions.openSeries, id != opened else { return }
                opened = id
                navigator?.open(SeriesRoute(id: id, zoom: false))
            }
    }
}
#endif
