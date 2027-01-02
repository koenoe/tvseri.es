import Foundation

/// What was tapped outside the app, until the shell has gone there
/// (`ShellView.open`)
extension AppModel {
    /// A message is always about a member's own things
    public func tapped(_ message: PushMessage) {
        guard phase == .signedIn else { return }
        tappedPlace = message.open
    }

    /// A link to the website, signed in or out. False where the app has
    /// nothing to show for it, a page only the website has or "Update
    /// tvseri.es": the browser is its place.
    public func tapped(_ link: URL) -> Bool {
        guard phase != .updateRequired, let place = AppPlace(link: link) else { return false }
        tappedPlace = place
        return true
    }

    /// The shell has gone where the last tap asked
    public func openedTappedPlace() {
        tappedPlace = nil
    }
}
