/// The tab bar: Home · Discover · You, and Search as the iOS 26 search tab
/// (Menu · top-right per screen, owner 6 Dec). It never changes per screen.
enum AppTab: Hashable {
    case home, discover, you, search
}
