import Core
import SwiftUI

/// One Library destination's page: its scroll and its read. Its overlays
/// (the Remote, watch history, the pickers) and toast are the Library's
/// `ProfilePresenter`, from the environment; the page's own controls go in
/// the system toolbar.
struct LibraryPageHost<Content: View>: View {
    let session: ProfileSession
    let section: ProfileSection
    /// Pages with the profile header also read the identity it shows.
    var withIdentity = false
    @ViewBuilder let content: () -> Content

    @Environment(AppModel.self) private var model
    @Environment(ProfilePresenter.self) private var presenter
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
        .task(id: session.username) {
            session.hydrateSection(section, model: model)
            await load(force: false)
        }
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

    private func load(force: Bool) async {
        if withIdentity {
            await session.loadWithIdentity(section, model: model, force: force)
        } else {
            await session.load(section, model: model, force: force)
        }
    }
}
