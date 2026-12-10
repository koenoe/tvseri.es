import Core
import SwiftUI

/// The Library's History: the diary newest first. Came from and Jump to
/// live in one place at a time (the web's desktop sidebar or its phone
/// sheet): in the sidebar's panel wherever the sidebar holds it
/// (`librarySidebarHostsPanel`), otherwise in the one Filter sheet from the
/// toolbar. The active filter under the title opens whichever holds it. A
/// row's ⋯ opens the Remote; its long-press unmarks or moves it.
struct LibraryHistoryPage: View {
    let session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.librarySidebarHostsPanel) private var panelInSidebar
    @Environment(LibraryNavigation.self) private var navigation: LibraryNavigation?

    var body: some View {
        LibraryPageHost(session: session, section: .history) {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                LibraryPageTitle(
                    title: "History",
                    summary: Self.summary(session.history),
                    onTapSummary: filtering ? { openFilter() } : nil
                )

                ProfileHistoryView(
                    session: session,
                    toast: presenter.toast,
                    onOpenRemote: { row, frame in
                        presenter.openRemote(
                            seriesID: row.seriesId,
                            title: row.title,
                            poster: row.poster,
                            color: row.backdropColor,
                            frame: frame,
                            model: model
                        )
                    },
                    onOpenHistory: { row in
                        presenter.openHistory(
                            seriesID: row.seriesId,
                            title: row.title,
                            poster: row.poster,
                            backdrop: "",
                            color: row.backdropColor,
                            model: model
                        )
                    },
                    controlsInToolbar: true
                )
            }
        }
        .libraryNavigationTitle("History")
        .toolbar {
            // The panel holds both of the sheet's sections: no second way in.
            if !panelInSidebar {
                ToolbarItem(placement: .primaryAction) {
                    LibraryFilterButton { presenter.open(.historyFilter) }
                        .disabled(session.history == nil)
                }
            }
        }
        // The diary is the writes: one made here (a row's long-press, the
        // Remote) or anywhere else shows on its next read.
        .onChange(of: model.profileStore.mutationGeneration) { _, _ in
            Task { await session.load(.history, model: model, force: true) }
        }
    }

    private var filtering: Bool { session.historyFrom != nil || session.historyMonth != nil }

    /// The filter's home: the sidebar's panel (held tall it slides over;
    /// open wide it's already beside the page), else the sheet.
    private func openFilter() {
        if panelInSidebar {
            navigation?.columnVisibility = .all
        } else {
            presenter.open(.historyFilter)
        }
    }

    /// "Netflix sync · 39 episodes" while Came from filters, else the total.
    static func summary(_ history: ProfileHistory?) -> String {
        guard let history else { return "" }
        if let cameFrom = history.cameFrom, let active = cameFrom.choices.first(where: { $0.isActive && $0.source != nil }) {
            return "\(active.label) · \(Self.episodes(cameFrom.activeCount ?? active.count))"
        }
        return history.episodesCount > 0 ? Self.episodes(history.episodesCount) : ""
    }

    private static func episodes(_ count: Int) -> String {
        count == 1 ? "1 episode" : "\(count.formatted()) episodes"
    }
}
