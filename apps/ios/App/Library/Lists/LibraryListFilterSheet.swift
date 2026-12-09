import Core
import SwiftUI

/// A shelf's Filter sheet: Find, Status on Watching, and Sort. A status or
/// sort applies at once and the sheet stays; Reset puts all three back.
struct LibraryListFilterSheet: View {
    @Bindable var session: ProfileSession
    var asSheet = true
    let onClose: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        if let library = session.library {
            let status = session.libraryFilter ?? library.filter
            LibraryFilterSheet(
                find: .init(title: library.title, query: $session.libraryQuery) { next in
                    Task { await session.loadLibrary(model: model, q: next) }
                },
                asSheet: asSheet,
                canReset: LibraryListSummary.isActive(library, status: status, query: session.libraryQuery),
                onReset: reset,
                onClose: onClose
            ) {
                if library.shelf == .watching, let filters = library.watchingFilters {
                    LibraryFilterSection(title: "Status") {
                        LibraryFilterRow(title: "All", count: filters.all, glyph: .eye16, selected: status == nil) {
                            pick(nil)
                        }
                        if filters.waiting > 0 || status == .waitingToBinge {
                            LibraryFilterRow(
                                title: "Waiting to binge",
                                count: filters.waiting,
                                glyph: .binge13,
                                selected: status == .waitingToBinge
                            ) {
                                pick(.waitingToBinge)
                            }
                        }
                        if filters.snoozed > 0 || status == .snoozed {
                            LibraryFilterRow(
                                title: "Snoozed",
                                count: filters.snoozed,
                                glyph: .pauseCircle16,
                                selected: status == .snoozed
                            ) {
                                pick(.snoozed)
                            }
                        }
                    }
                }

                if !library.sorts.isEmpty {
                    LibraryFilterSection(title: "Sort") {
                        ForEach(library.sorts) { option in
                            let selected = option.id == library.sort
                            LibraryFilterRow(title: option.label, glyph: selected ? .check16 : nil, selected: selected) {
                                Task { await session.loadLibrary(model: model, sort: option.id) }
                            }
                        }
                    }
                }
            }
        }
    }

    private func pick(_ status: ProfileLibrary.WatchingFilter?) {
        session.libraryFilter = status
        Task { await session.loadLibrary(model: model, filter: status, clearFilter: status == nil) }
    }

    private func reset() {
        session.libraryFilter = nil
        session.libraryQuery = ""
        Task {
            await session.loadLibrary(model: model, q: "", clearFilter: true, clearLetter: true)
        }
    }
}
