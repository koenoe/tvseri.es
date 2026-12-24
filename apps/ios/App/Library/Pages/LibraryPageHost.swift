import Core
import SwiftUI

/// One Library destination's page: its scroll and its read. Its overlays
/// (the Remote, watch history, the pickers) and toast are the Library's
/// `ProfilePresenter`, from the environment; the page's own controls go in
/// the system toolbar.
struct LibraryPageHost<Content: View>: View {
    let session: ProfileSession
    let section: ProfileSection
    /// The shelf a `.library` page shows: the session holds one at a time.
    var shelf: ProfileLibrary.Shelf?
    @ViewBuilder let content: () -> Content

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
    @Environment(\.libraryIsOwner) private var isOwner
    /// The app's UTC day (`DayClock`).
    @Environment(\.today) private var today

    var body: some View {
        ScrollView {
            content()
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.bottom, Spacing.s64)
                // The page's top, which never loads: the parity tests'
                // anchor for every block below it.
                .background(alignment: .top) { Color.clear.frame(height: 0).recordsSnapshotFrame("library-page-top") }
        }
        .ignoresSafeArea(.keyboard)
        .background(Color(.ground))
        .scrollIndicators(.hidden)
        .scrollDisabled(presenter.presentation.inPageTarget != nil)
        .offlinePage(isOffline, needing: isOwner ? .offlineLibrary : .offlineProfile) { await retry() }
        .task(id: [session.username, shelf?.rawValue]) { await load(force: false) }
        // A mark moves its series between lanes from the store; a bulk write
        // places none, so the page reads again.
        .onChange(of: model.profileStore.bulkGeneration) { _, _ in
            Task { await load(force: true) }
        }
        // The UTC day turned with the page open: its answer is a day old
        // (Calendar's Today, Overview's day words), so it reads again.
        .onChange(of: today) { _, _ in
            Task { await load(force: false) }
        }
    }

    /// Yours has no name to read by until the member is known.
    private var waitsForMember: Bool { isOwner && session.isUnnamed }

    private var isOffline: Bool {
        if waitsForMember { return model.memberFailure == .offline }
        // Another shelf's answer is nothing kept for this one.
        if let shelf, session.library?.shelf != shelf { return session.libraryError?.isOffline == true }
        return session.isOffline(section)
    }

    private func retry() async {
        guard !waitsForMember else { return await model.refresh() }
        await session.retry(section, model: model)
        // And the identity, which failed beside it.
        if !isOffline { await load(force: false) }
    }

    /// Every page reads the identity beside its own answer: the menu's
    /// details and the bar's pill show it on every page.
    private func load(force: Bool) async {
        // Before the member is known the page draws its placeholders.
        if let shelf, !session.isUnnamed {
            // A link with a member's lens (Favourites' count: New to you)
            // set the shelf and lens before selecting this page: kept.
            let lens = session.libraryShelf == shelf ? session.libraryWith : nil
            if session.library?.shelf != shelf || session.libraryShelf != shelf || session.library?.withFilter != lens {
                return await session.selectShelf(shelf, withFilter: lens, model: model)
            }
        }
        await session.loadWithIdentity(section, model: model, force: force)
    }
}
