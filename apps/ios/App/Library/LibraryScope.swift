import Core
import SwiftUI

extension View {
    /// One Library's place, host and answers around its pages, yours (the
    /// tab's, `OwnerLibrary`) or a member's (`MemberLibraryScreen`): whose it is, where
    /// it is (`LibraryNavigation`, told the pose's `layout`), its presentation
    /// host, its reads, and the stack its overlays push a series on
    /// (`navigator`: yours, or the tab's a member's was pushed on).
    func libraryScope(
        navigation: LibraryNavigation,
        presenter: ProfilePresenter,
        isOwner: Bool,
        layout: LibraryNavigation.Layout,
        navigator: DiscoverNavigator?
    ) -> some View {
        modifier(LibraryScope(
            navigation: navigation,
            presenter: presenter,
            isOwner: isOwner,
            layout: layout,
            navigator: navigator
        ))
    }
}

private struct LibraryScope: ViewModifier {
    let navigation: LibraryNavigation
    let presenter: ProfilePresenter
    let isOwner: Bool
    let layout: LibraryNavigation.Layout
    let navigator: DiscoverNavigator?

    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        let session = presenter.session
        let signedIn = model.phase == .signedIn
        content
            .environment(\.libraryIsOwner, isOwner)
            .onChange(of: layout, initial: true) { _, layout in navigation.adopt(layout) }
            .environment(navigation)
            .profilePresenter(presenter)
            // Outside the presenter, so its overlays (a calendar day's
            // popover, card and sheet), drawn outside the stack where a
            // `NavigationLink` has nothing to push on, push on it too.
            .environment(navigator)
            .task(id: "\(session.username)/\(signedIn)") {
                // Signed out a member's Library is their year alone (the web
                // serves only Stats signed out): nothing else is read.
                guard !session.username.isEmpty, signedIn else { return }
                session.hydrateCached(model: model)
                async let overview: Void = session.loadOverview(model: model)
                // Every shelf's count rides on any shelf's answer: the menu's
                // counts come with the first. A shelf on screen reads its own;
                // a second read here could win over it and leave the page on
                // its ghosts.
                if session.library == nil, navigation.shown.shelf == nil {
                    await session.loadLibrary(model: model, shelf: .watching)
                }
                await overview
            }
            // A mark moves its series between lanes from the store; a bulk
            // write places none, so the hub reads again (on screen its page
            // does), never joining a read from before the write.
            .onChange(of: model.profileStore.bulkGeneration) { _, _ in
                guard navigation.shown != .overview else { return }
                Task { await session.loadOverview(model: model, force: true, joining: false) }
            }
    }
}

extension LibraryProfileActions {
    /// The landing's actions for `presenter`'s Library: a member's Follow,
    /// signed in (the profile header's until 10 Dec); none on yours.
    @MainActor
    init(presenter: ProfilePresenter, isOwner: Bool, model: AppModel, shown: LibraryDestination, bold: Bool) {
        let session = presenter.session
        var follow: Follow?
        if !isOwner, model.phase == .signedIn, !session.username.isEmpty {
            let state: Follow.State = if let identity = session.identity {
                identity.following.map { .following($0) } ?? .unavailable
            } else {
                .loading
            }
            let toast = presenter.toast
            follow = Follow(state: state, busy: session.isTogglingFollow) { [model] in
                Task { await session.pressFollow(model: model, toast: toast) }
            }
        }
        self.init(follow: follow, isShown: shown == .overview, bold: bold)
    }
}
