/// The tab bar: Home · Discover · You. It never changes per screen. Search is
/// being designed (owner, 6 Dec) and isn't in the app yet.
enum AppTab: Hashable {
    case home, discover, you
}
