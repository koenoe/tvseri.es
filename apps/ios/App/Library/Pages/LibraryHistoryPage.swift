import Core
import SwiftUI

/// The Library's History: the diary newest first; Came from and Jump to in
/// one Filter sheet from the toolbar (the active filter under the title
/// reopens it); the year → month index in a side panel (beside the page open
/// wide, sliding in closed and held tall). A row's ⋯ opens the Remote; its
/// long-press unmarks or moves it.
struct LibraryHistoryPage: View {
    let session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @State private var filterOpen = false
    @State private var panelOpen: Bool

    /// `panelOpen`: the page shows with its month index out (a snapshot).
    init(session: ProfileSession, panelOpen: Bool = false) {
        self.session = session
        self._panelOpen = State(initialValue: panelOpen)
    }

    var body: some View {
        LibraryPageHost(session: session, section: .history) {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                LibraryPageTitle(
                    title: "History",
                    summary: Self.summary(session.history),
                    onTapSummary: session.historyFrom == nil && session.historyMonth == nil ? nil : { filterOpen = true }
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
        .librarySidePanel("Months", isOpen: $panelOpen) {
            LibraryHistoryPanel(session: session) { panelOpen = false }
        }
        .libraryNavigationTitle("History")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button {
                    filterOpen = true
                } label: {
                    Label("Filter", systemImage: "line.3.horizontal.decrease")
                }
                .disabled(session.history == nil)
            }
        }
        .sheet(isPresented: $filterOpen) {
            LibraryHistoryFilterSheet(session: session) { filterOpen = false }
        }
        // The diary is the writes: one made here (a row's long-press, the
        // Remote) or anywhere else shows on its next read.
        .onChange(of: model.profileStore.mutationGeneration) { _, _ in
            Task { await session.load(.history, model: model, force: true) }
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
