import Core
import SwiftUI

/// A Filter sheet's Reset, as its toolbar's trailing item (a sheet's own
/// actions sit in its bar, not in its content): in the system sheet's
/// toolbar, and in the closed card's header beside Close. Built from the
/// session by the overlay host, so both forms read one rule. Dimmed, not
/// removed, while nothing is set, so the bar keeps its place.
struct LibraryFilterReset {
    let isEnabled: Bool
    let action: () -> Void
}

extension ProfileSession {
    /// A Filter sheet's Reset; nil where the sheet picks one thing and has
    /// nothing to reset (Months, Your year's).
    func filterReset(for filter: ProfileOverlay.Filter, model: AppModel) -> LibraryFilterReset? {
        switch filter {
        case .library:
            guard let library else { return nil }
            let status = libraryFilter ?? library.filter
            return LibraryFilterReset(
                isEnabled: LibraryListSummary.isActive(library, status: status, query: libraryQuery)
            ) {
                Task { await self.resetLibraryFilters(model: model) }
            }
        case .history:
            return LibraryFilterReset(isEnabled: historyFrom != nil || historyMonth != nil) {
                Task { await self.loadHistory(model: model, clearSource: true, clearMonth: true) }
            }
        case .calendarMonths, .statsYears, .circle:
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
