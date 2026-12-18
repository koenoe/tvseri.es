#if DEBUG
/// Debug builds: how often a fold re-evaluates the Library's split view and
/// Overview and writes the navigation's layout state, for `LibraryFoldTests`
/// (a fold froze the device on Overview, 10 Dec). Main thread only.
@MainActor
enum LayoutProbe {
    enum Event: Hashable {
        case libraryBody, overviewBody, menuBody, memberBody, adopt, adoptChange
        /// The shell's body (`SettingsOpenTests`, `SearchOpenTests`).
        case shellBody
        /// Home's Spotlight deck (`SearchOpenTests`).
        case spotlightBody
        /// Connected apps' list and its cards (`ConnectedAppsSettingsTests`:
        /// putting Settings' sidebar away re-evaluates none of them).
        case connectedAppsBody, passBody
        /// Settings' list (the same test: the sidebar's own toggle
        /// re-evaluates none of its rows).
        case settingsListBody
        /// A "look here" ring drawn (`PassStateTests`)
        case flashRing
    }

    static var counts: [Event: Int] = [:]

    static func hit(_ event: Event) {
        counts[event, default: 0] += 1
    }
}
#endif
