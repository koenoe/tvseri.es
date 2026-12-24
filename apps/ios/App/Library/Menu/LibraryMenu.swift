import Core
import SwiftUI

/// The Library's menu: open wide beside the page, held tall and closed
/// sliding over it, the same on every page (owner, 10 Dec: navigation only;
/// a page's options are a sheet from its toolbar). The compact identity
/// heads it and is the way to the landing, the profile's own page (the
/// web's `/u/{name}`), a plain link never marked (owner, 11 Dec); then the
/// pages in the web's tab order, with glyphs and counts, the shown one
/// marked and kept in view; then, after a rule, the identity's details
/// (`LibraryIdentityDetails`). Your Settings tops the menu's card, level
/// with the menu button (`LibrarySettingsButton`), never with a page's
/// actions.
struct LibraryMenu: View {
    @Bindable var session: ProfileSession
    let facts: LibraryMenuFacts

    @Environment(LibraryNavigation.self) private var navigation
    @Environment(AppModel.self) private var model

    var body: some View {
        #if DEBUG
        let _ = LayoutProbe.hit(.menuBody)
        #endif
        let signedIn = model.phase == .signedIn
        VStack(alignment: .leading, spacing: Spacing.s12) {
            identity(signedIn: signedIn)

            ScrollViewReader { proxy in
                ScrollView {
                    LibraryMenuPages(session: session, facts: facts, signedIn: signedIn) {
                        navigation.select($0)
                    }
                }
                .scrollIndicators(.hidden)
                .scrollBounceBehavior(.basedOnSize)
                // The shown page's row in view (owner, 11 Dec: Your year sat
                // under the fold of a menu opened over it). No anchor: the
                // least scroll that shows it, none when it already shows; no
                // animation on opening, so the menu looks as it always was.
                .onAppear { proxy.scrollTo(navigation.shown) }
                .onChange(of: navigation.shown) { _, shown in
                    proxy.scrollTo(shown)
                }
                // Open wide the sidebar comes back with its rows' scroll.
                .onChange(of: navigation.menuShown) { _, shown in
                    if shown { proxy.scrollTo(navigation.shown) }
                }
                // A row the answer adds above it (Up to date, once the
                // answer counts it) pushes the shown row down after the
                // opening scroll: Your year ended 54 pt under the card's
                // foot open wide at the largest text size.
                .onChange(of: LibraryDestination.menu(signedIn: signedIn, counts: facts.counts, shown: navigation.shown)) {
                    proxy.scrollTo(navigation.shown)
                }
            }
        }
        // Right under the menu's bar (owner, 11 Dec: a 90 pt band sat
        // between the bar and the identity).
        .padding([.horizontal, .bottom], Spacing.s12)
    }

    /// Signed out a member's profile is their year alone (the web serves
    /// no landing to visitors): the identity names them and opens nothing.
    /// It stands in the place of the "Library" title, which stays for
    /// VoiceOver on the column.
    @ViewBuilder
    private func identity(signedIn: Bool) -> some View {
        if signedIn {
            Button {
                navigation.select(.overview)
            } label: {
                // A row's box without its top: never marked, so nothing
                // shows it, and the bar is right above.
                ProfileSessionHeader(session: session)
                    .recordsSnapshotFrame("library-identity")
                    .padding([.horizontal, .bottom], Spacing.s12)
                    .contentShape(.rect(cornerRadius: 14))
            }
            .buttonStyle(.plain)
            .accessibilityHint("Opens the profile")
            .accessibilityIdentifier("library-landing")
        } else {
            ProfileSessionHeader(session: session)
                .recordsSnapshotFrame("library-identity")
                .padding(.horizontal, Spacing.s12)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
