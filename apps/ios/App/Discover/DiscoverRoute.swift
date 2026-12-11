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

/// A stack's pushes for the controls that aren't links, and its way through
/// Discover's landings: a landing's chips push a landing, a decade's sheet
/// a series, a page's overlay a person; the crumbs and end cards go back.
/// Every push lands on the stack's path, never beside it: a page pushed by
/// state (`navigationDestination(item:)`) sits outside the path, and the
/// next link's append rebuilt the stack with it back on top (11 Dec: a
/// person's Known for series flashed up, the person slid back over it).
/// On Discover's own stack back is to Discover's first page ("Back to
/// Discover", the web's); on another tab's stack (a landing opened from a
/// series, Home or the Library) it is back to where the first landing was
/// opened from ("Back"). Set up by `.landingNavigation(path:)`, so no
/// closure sits in the environment.
@MainActor
@Observable
final class DiscoverNavigator {
    @ObservationIgnored private var path: Binding<NavigationPath>?
    /// The stack is Discover's own.
    let onDiscover: Bool
    /// Off Discover: how deep the stack was under its first landing.
    @ObservationIgnored private var origin: Int?

    init(onDiscover: Bool = false) {
        self.onDiscover = onDiscover
    }

    /// The stack it drives, set as its root appears.
    func attach(_ path: Binding<NavigationPath>) {
        self.path = path
    }

    /// Pushes one page: one append, the pages under it kept.
    func open(_ route: some Hashable) {
        path?.wrappedValue.append(route)
    }

    /// A landing or index came on screen: off Discover, the stack under the
    /// first one of a run is where Back returns to.
    func landingAppeared() {
        guard !onDiscover, let count = path?.wrappedValue.count, count > 0 else { return }
        if origin.map({ count - 1 < $0 }) ?? true { origin = count - 1 }
    }

    /// The stack shrank: popped past the first landing, the run is over.
    func stackChanged(to count: Int) {
        if let origin, count <= origin { self.origin = nil }
    }

    /// The crumb's and the end card's Back.
    func back() {
        guard !onDiscover else { return backToDiscover() }
        guard let path else { return }
        let count = path.wrappedValue.count
        let drop = count - (origin ?? max(0, count - 1))
        if drop > 0 { path.wrappedValue.removeLast(drop) }
        origin = nil
    }

    func backToDiscover() {
        path?.wrappedValue = NavigationPath()
    }

    /// The hub section Discover scrolls to once it's back (a length's crumb:
    /// the web's `/discover#duration`); Discover clears it when it has.
    var section: String?

    func backToDiscover(section: String) {
        self.section = section
        backToDiscover()
    }
}

extension LandingKind {
    /// The section's mark (the web's `SECTION_GLYPHS`): a calm tile's,
    /// drawn at 24 open wide, and Where's halves' heads.
    var calmGlyph: Glyph {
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
