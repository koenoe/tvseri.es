#if DEBUG
/// Debug builds: how often a fold re-evaluates the Library's split view and
/// Overview and writes the navigation's layout state, for `LibraryFoldTests`
/// (a fold froze the device on Overview, 10 Dec). Main thread only.
@MainActor
enum LayoutProbe {
    enum Event: Hashable {
        case splitBody, overviewBody, menuBody, memberBody, adopt, adoptChange, visibilityWrite, visibilityChange
        /// The shell's body and Settings' (`SettingsOpenTests`).
        case shellBody, settingsBody
    }

    static var counts: [Event: Int] = [:]

    static func hit(_ event: Event) {
        counts[event, default: 0] += 1
    }
}
#endif
