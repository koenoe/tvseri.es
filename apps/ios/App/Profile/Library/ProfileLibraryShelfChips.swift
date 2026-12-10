import Core
import SwiftUI

/// Web `ShelfChips` (`ShelfLinks.tsx`): the Library's shelves on the shared
/// pill rail (`PillRail`), across Closed, Held Tall, and Open Wide.
struct ProfileLibraryShelfChips: View {
    /// nil when the counts didn't load: every chip shows without a count and
    /// none is disabled, as the web's chips do when their summary read fails.
    let counts: ProfileLibrary.Counts?
    let activeShelf: ProfileLibrary.Shelf
    var onSelect: (ProfileLibrary.Shelf) -> Void

    var body: some View {
        PillRail(pills: pills, selection: activeShelf, onSelect: onSelect)
    }

    private var pills: [PillRail<ProfileLibrary.Shelf>.Pill] {
        ProfileLibrary.Shelf.displayCases.map { shelf in
            let count = counts?.count(for: shelf) ?? 0
            return .init(
                id: shelf,
                label: shelf.label,
                glyph: glyph(for: shelf),
                count: count,
                disabled: counts != nil && count == 0 && shelf != activeShelf
            )
        }
    }

    private func glyph(for shelf: ProfileLibrary.Shelf) -> Glyph {
        switch shelf {
        case .watching: .eye13
        case .upToDate: .complete13
        case .watchlist: .bookmark13
        case .finished: .complete13
        case .stopped: .stop13
        case .favourites: .heart13
        case .all, .unknown: .show13
        }
    }
}
