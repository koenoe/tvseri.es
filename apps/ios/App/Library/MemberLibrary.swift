import Core
import SwiftUI

/// A member's Library, pushed on the viewer's stack (Home, Discover, Search,
/// a series, your Library; `MemberRoute`): the one menu, pages and rules,
/// with the member as the owner shown. The system's push brings it and its
/// Back, edge swipe and reselected tab take it away, back to the place it
/// was opened from, which the stack keeps as it was. Its place and host are
/// the entry's own, so it never touches your Library's. Signed out it is
/// the member's year alone, the one profile page the web serves everyone.
///
/// The same structure as yours in every pose: the landing first, the menu
/// button leading and Follow the landing's one action. Closed and held tall
/// the menu slides in over the page; open wide it sits beside it
/// (`MemberLibraryColumns`).
struct MemberLibraryScreen: View {
    let route: MemberRoute

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.memberNavigator) private var navigator
    /// The tab stack's push (`memberNavigation()` hands it on).
    @Environment(DiscoverNavigator.self) private var stackNavigator: DiscoverNavigator?
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.dismiss) private var dismiss

    /// Their picks onto the stack they're on (`MemberLibraries.route`).
    private func routePick(for entry: MemberLibraryEntry) -> ((LibraryDestination) -> Bool)? {
        guard let navigator else { return nil }
        return { [weak entry] destination in
            guard let entry else { return false }
            return navigator.members.route(destination, in: entry, on: navigator.path)
        }
    }

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.memberBody)
        #endif
        let entry = route.entry
        let navigation = entry.navigation
        let session = entry.presenter.session
        let layout = LibrarySplitView.layout(for: pose)
        let isOwner = session.isOwnProfile(model: model)
        let signedIn = model.phase == .signedIn
        let actions = LibraryProfileActions(
            presenter: entry.presenter,
            isOwner: isOwner,
            model: model,
            shown: navigation.shown,
            bold: legibility == .bold
        )

        Group {
            if session.memberGone {
                // No such member (an unknown handle, or an account deleted
                // since): the web's 404 page, its Go back the stack's.
                PageFailureView(failure: .notFound, retry: {}, onGoBack: { dismiss() })
                    .recordsSnapshotFrame("member-library-not-found")
            } else {
                MemberLibraryColumns(
                    navigation: navigation,
                    session: session,
                    facts: LibraryMenuFacts(counts: session.library?.counts),
                    layout: layout,
                    actions: actions
                )
            }
        }
        // Named by their handle (VoiceOver, the Back menu).
        .navigationTitle(Text(verbatim: "@\(session.username)"))
        .toolbarTitleDisplayMode(.inline)
        .toolbar(removing: .title)
        .libraryScope(
            navigation: navigation,
            presenter: entry.presenter,
            isOwner: isOwner,
            layout: layout,
            navigator: stackNavigator
        )
        .onChange(of: signedIn, initial: true) { _, signedIn in
            // Signed out their year is the root, with no landing under it:
            // picks stay in place.
            navigation.routesPick = signedIn ? routePick(for: entry) : nil
            if !signedIn { navigation.select(LibraryDestination.first(signedIn: false)) }
        }
    }
}
