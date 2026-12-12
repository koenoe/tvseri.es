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
    }

    static var counts: [Event: Int] = [:]

    static func hit(_ event: Event) {
        counts[event, default: 0] += 1
    }
}
#endif
