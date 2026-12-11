import Core
import SwiftUI

/// A Filter sheet's Reset, as its toolbar's trailing item (audit LB35: a
/// sheet's own actions sit in its bar, not in its content): in the system
/// sheet's toolbar, and in the closed card's header beside Close. Built from
/// the session by the overlay host, so both forms read one rule. Dimmed, not
/// removed, while nothing is set, so the bar keeps its place.
struct LibraryFilterReset {
    let isEnabled: Bool
    let action: () -> Void
}

extension ProfileSession {
    /// The Reset of the overlay's Filter sheet; nil where the sheet picks
    /// one thing and has nothing to reset (Months, Your year's).
    func filterReset(for overlay: ProfileOverlay, model: AppModel) -> LibraryFilterReset? {
        switch overlay {
        case .libraryFilter:
            guard let library else { return nil }
            let status = libraryFilter ?? library.filter
            return LibraryFilterReset(
                isEnabled: LibraryListSummary.isActive(library, status: status, query: libraryQuery)
            ) {
                Task { await self.resetLibraryFilters(model: model) }
            }
        case .historyFilter:
            return LibraryFilterReset(isEnabled: historyFrom != nil || historyMonth != nil) {
                Task { await self.loadHistory(model: model, clearSource: true, clearMonth: true) }
            }
        case .series, .calendarDay, .calendarMonths, .statsYears, .circleFilter:
            return nil
        }
    }
}

/// The Reset button both forms draw.
struct LibraryFilterResetButton: View {
    let reset: LibraryFilterReset

    var body: some View {
        Button("Reset", action: reset.action)
            .disabled(!reset.isEnabled)
            .accessibilityHint("Shows everything again")
    }
}
