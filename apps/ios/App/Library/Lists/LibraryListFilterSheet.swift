import Core
import SwiftUI

/// A shelf's Filter sheet: Find, a member's Show (New to you, You both:
/// the web's visitor chips), Status on Watching, Sort, and From letter
/// sorted A–Z. A choice applies
/// at once and the sheet stays; Reset (the bar's) puts them all back.
struct LibraryListFilterSheet: View {
    @Bindable var session: ProfileSession
    var asSheet = true
    var reset: LibraryFilterReset?
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    /// The read waiting for a pause in the typing.
    @State private var typing: Task<Void, Never>?

    var body: some View {
        if let library = session.library {
            let status = session.libraryFilter ?? library.filter
            LibraryFilterSheet(
                find: .init(title: library.title, query: query),
                asSheet: asSheet,
                reset: reset,
                onClose: onClose
            ) {
                // A member's shelf only: the server sends no counts for your own.
                if !library.isOwner, let visitor = library.visitorFilters,
                   visitor.newCount > 0 || visitor.sharedCount > 0 {
                    LibraryFilterSection(title: "Show") {
                        LibraryFilterRow(title: "All", glyph: .eye16, selected: library.withFilter == nil) {
                            show(nil)
                        }
                        if visitor.newCount > 0 || library.withFilter == .new {
                            LibraryFilterRow(
                                title: "New to you",
                                count: visitor.newCount,
                                glyph: .sparkle13,
                                selected: library.withFilter == .new
                            ) {
                                show(.new)
                            }
                        }
                        if visitor.sharedCount > 0 || library.withFilter == .shared {
                            LibraryFilterRow(
                                title: "You both",
                                count: visitor.sharedCount,
                                glyph: .users13,
                                selected: library.withFilter == .shared
                            ) {
                                show(.shared)
                            }
                        }
                    }
                }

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

                if library.sort == "az", !library.letters.isEmpty {
                    LibraryFilterSection(title: "From letter") {
                        LibraryFilterLetters(letters: library.letters, active: library.fromLetter) { letter in
                            Task { await session.loadLibrary(model: model, fromLetter: letter, clearLetter: letter == nil) }
                        }
                    }
                }
            }
        }
    }

    /// What's typed, and only that, reads the shelf: an answer, another shelf
    /// and Reset write `libraryQuery` too, and mustn't start or stop a read.
    private var query: Binding<String> {
        Binding {
            session.libraryQuery
        } set: { text in
            guard text != session.libraryQuery else { return }
            session.libraryQuery = text
            typing?.cancel()
            typing = Task {
                if !text.isEmpty {
                    try? await Task.sleep(for: .milliseconds(250))
                    // Emptied by Reset or another shelf in the pause.
                    guard !Task.isCancelled, !session.libraryQuery.isEmpty else { return }
                }
                await session.loadLibrary(model: model, q: text)
            }
        }
    }

    private func pick(_ status: ProfileLibrary.WatchingFilter?) {
        session.libraryFilter = status
        Task { await session.loadLibrary(model: model, filter: status, clearFilter: status == nil) }
    }

    private func show(_ with: ProfileLibrary.WithFilter?) {
        Task { await session.loadLibrary(model: model, withFilter: with, clearWithFilter: with == nil) }
    }
}
