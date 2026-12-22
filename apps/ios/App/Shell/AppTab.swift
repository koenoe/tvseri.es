import SwiftUI

/// The tab bar: Home · Discover · Library, plus the detached Search circle (`role: .prominent`
/// on iOS 27 / `.search` earlier) that toggles the Search overlay without leaving the
/// current tab (`Search-redesign.dc.html`). Every tab icon comes from the 22 pt `Glyph` set
/// so optical size and stroke weight match across the pill and detached Search circle.
enum AppTab: CaseIterable, Hashable {
    case home, discover, library, search

    var glyph: Glyph {
        switch self {
        case .home: .home22
        case .discover: .layoutGrid22
        case .library: .library22
        case .search: .search22
        }
    }

    var title: LocalizedStringResource {
        switch self {
        case .home: .tabHome
        case .discover: .tabDiscover
        case .library: .tabLibrary
        case .search: .tabSearch
        }
    }

    /// Search's circle apart from the pill.
    static var searchRole: TabRole {
        if #available(iOS 27.0, *) { .prominent } else { .search }
    }
}
