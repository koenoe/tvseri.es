import Core
import SwiftUI

/// A push on Discover's stack: a landing, or a kind's index of them.
enum DiscoverRoute: Hashable {
    case landing(LandingKind, slug: String)
    case index(LandingKind)

    /// The page a tile, chip or card opens; nil where the app has none.
    init?(_ target: LandingTarget) {
        guard target.opens else { return nil }
        if let slug = target.slug {
            self = .landing(target.kind, slug: slug)
        } else {
            self = .index(target.kind)
        }
    }
}

/// Discover's stack for the controls that aren't links: a landing's chips
/// push a landing, the end cards and crumbs go back to Discover's first
/// page. Injected by `DiscoverRoot`, like `MemberNavigator`, so no closure
/// sits in the environment.
@MainActor
@Observable
final class DiscoverNavigator {
    @ObservationIgnored private var path: Binding<NavigationPath>?

    /// The stack it drives: `DiscoverRoot`'s, set as it appears.
    func attach(_ path: Binding<NavigationPath>) {
        self.path = path
    }

    func open(_ route: DiscoverRoute) {
        path?.wrappedValue.append(route)
    }

    func backToDiscover() {
        path?.wrappedValue = NavigationPath()
    }
}

extension LandingKind {
    /// The lens's mark (the web's section glyphs), at 18: the open-wide
    /// panel's rows and a calm tile. The pills carry none, as the board.
    var rowGlyph: Glyph {
        switch self {
        case .duration: .variantHourglass18
        case .decade: .calendar18
        case .country: .globe18
        case .language: .language18
        case .network: .variantBuilding18
        case .theme, .genre, .unknown: .tag18
        }
    }
}
