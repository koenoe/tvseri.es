import Core
import SwiftUI

/// The Library's menu: open wide beside the page, held tall and closed
/// sliding over it, the same on every page (owner, 10 Dec: navigation only;
/// a page's options are a sheet from its toolbar). The compact identity
/// heads it and is the way to the landing, the profile's own page (the
/// web's `/u/{name}`), a plain link never marked (owner, 11 Dec); then the
/// pages in the web's tab order, with glyphs and counts, the shown one
/// marked and kept in view; then, after a rule, the identity's details
/// (`LibraryIdentityDetails`). Your Settings is the sidebar's own bar item
/// (`LibrarySettingsItem`), never in the menu or with a page's actions.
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
                    VStack(spacing: MenuRow.spacing) {
                        ForEach(LibraryDestination.menu(signedIn: signedIn, counts: facts.counts, shown: navigation.shown), id: \.self) { destination in
                            LibraryMenuRow(
                                destination: destination,
                                selected: navigation.shown == destination,
                                count: facts.counts[destination]
                            ) {
                                navigation.select(destination)
                            }
                        }
                    }
                    // In the rows' scroll: the card keeps the window's height
                    // and the details scroll in under the pages (owner's
                    // board, 11 Dec). Signed out a member is their year alone.
                    if signedIn {
                        LibraryIdentityDetails(session: session)
                            .padding(.top, Spacing.s16)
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
                // Held tall the split view keeps its column between showings.
                .onChange(of: navigation.menuShown) { _, shown in
                    if shown { proxy.scrollTo(navigation.shown) }
                }
            }
        }
        // Right under the menu's bar (owner, 11 Dec: a 90 pt band sat
        // between the bar and the identity).
        .padding([.horizontal, .bottom], Spacing.s12)
    }

    /// Signed out a member's profile is their year alone (the web serves
    /// no landing to visitors): the identity names them and opens nothing.
    @ViewBuilder
    private func identity(signedIn: Bool) -> some View {
        if signedIn {
            Button {
                navigation.select(.overview)
            } label: {
                // A row's box without its top: never marked, so nothing
                // shows it, and the bar is right above.
                LibraryIdentity(session: session)
                    .padding([.horizontal, .bottom], Spacing.s12)
                    .contentShape(.rect(cornerRadius: 14))
            }
            .buttonStyle(.plain)
            .accessibilityHint("Opens the profile")
            .accessibilityIdentifier("library-landing")
        } else {
            LibraryIdentity(session: session)
                .padding(.horizontal, Spacing.s12)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
