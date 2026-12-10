import Core
import SwiftUI

extension View {
    /// One Library's place, host and answers around its pages, yours (the
    /// split view) or a member's (`MemberLibraryScreen`): whose it is, where
    /// it is (`LibraryNavigation`, told the pose's `layout`), its presentation
    /// host, and its reads. A member's Library closed is two levels of a
    /// stack (their root list, the page over it): the list reads, and the
    /// level in sight hosts the overlays (`hostsOverlays`), never both.
    func libraryScope(
        navigation: LibraryNavigation,
        presenter: ProfilePresenter,
        isOwner: Bool,
        layout: LibraryNavigation.Layout,
        loads: Bool = true,
        hostsOverlays: Bool = true
    ) -> some View {
        modifier(LibraryScope(
            navigation: navigation,
            presenter: presenter,
            isOwner: isOwner,
            layout: layout,
            loads: loads,
            hostsOverlays: hostsOverlays
        ))
    }
}

private struct LibraryScope: ViewModifier {
    let navigation: LibraryNavigation
    let presenter: ProfilePresenter
    let isOwner: Bool
    let layout: LibraryNavigation.Layout
    let loads: Bool
    let hostsOverlays: Bool

    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        let session = presenter.session
        let signedIn = model.phase == .signedIn
        content
            .environment(\.libraryIsOwner, isOwner)
            .onChange(of: layout, initial: true) { _, layout in navigation.adopt(layout) }
            .environment(navigation)
            .profilePresenter(presenter, hostsOverlays: hostsOverlays)
            .task(id: "\(session.username)/\(signedIn)/\(loads)") {
                // Signed out a member's Library is their year alone (the web
                // serves only Stats signed out): nothing else is read.
                guard loads, !session.username.isEmpty, signedIn else { return }
                session.hydrateCached(model: model)
                async let overview: Void = session.loadOverview(model: model)
                // Every shelf's count rides on any shelf's answer: the menu's
                // counts come with the first.
                if session.library == nil {
                    await session.loadLibrary(model: model, shelf: .watching)
                }
                await overview
            }
            // A mark moves its series between lanes from the store; a bulk
            // write places none, so the hub reads again.
            .onChange(of: model.profileStore.bulkGeneration) { _, _ in
                guard loads else { return }
                Task { await session.loadOverview(model: model, force: true) }
            }
    }
}
