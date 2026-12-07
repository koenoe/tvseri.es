/// The tab bar: Home · Discover · You, plus the detached Search circle (`role: .search`)
/// that toggles the Search overlay without leaving the current tab (`Search-redesign.dc.html`).
enum AppTab: Hashable {
    case home, discover, you, search
}
