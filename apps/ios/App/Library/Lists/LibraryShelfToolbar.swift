import SwiftUI

/// A shelf's toolbar, one item per role (audit 10 Dec, items 4 and 7):
/// Filter and Select as plain items, and Done, select mode's way out, as
/// its own confirmation. Every item is mounted from the first frame and only
/// switches on, off or out of sight in place, so nothing pops in when the
/// shelf lands, and the items are the same in every pose (HIG iPhone Duo:
/// keep controls where people found them).
struct LibraryShelfToolbar: Equatable {
    enum Item: Equatable {
        case filter, select, done
    }

    /// Where an item sits, by what it does: the Duo's vertical bar sorts by
    /// role, not by side.
    enum Role: Equatable {
        case trailing, confirmation

        var placement: ToolbarItemPlacement {
            switch self {
            case .trailing: .topBarTrailing
            case .confirmation: .confirmationAction
            }
        }
    }

    struct Entry: Equatable {
        let item: Item
        let role: Role
        let priority: ToolbarItemVisibilityPriority
        let isEnabled: Bool
        let isHidden: Bool
    }

    let filter: Entry
    let select: Entry
    let done: Entry

    /// In the bar's order.
    var entries: [Entry] { [filter, select, done] }

    /// `canSelect`: the loaded shelf has a bulk action and series to take
    /// it. An owner's shelf keeps Select in place, disabled, when there's
    /// nothing to select; only a shelf that isn't the viewer's has none.
    init(isLoading: Bool, isSelecting: Bool, isOwner: Bool, canSelect: Bool) {
        // The page's actions are what it's for: kept in the bar before the
        // system's overflow takes anything.
        filter = Entry(item: .filter, role: .trailing, priority: .high, isEnabled: !isLoading, isHidden: false)
        select = Entry(
            item: .select,
            role: .trailing,
            priority: .high,
            isEnabled: !isLoading && canSelect,
            isHidden: isSelecting || (!isLoading && !isOwner)
        )
        done = Entry(item: .done, role: .confirmation, priority: .high, isEnabled: true, isHidden: !isSelecting)
    }
}
