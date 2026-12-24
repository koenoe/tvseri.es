import Core
import SwiftUI

/// The menu's body (`LibraryMenu`, the sidebar or sliding menu): the pages
/// in the web's tab order with glyphs and counts, the shown one marked; then,
/// after a rule, the identity's details (owner-approved, 11 Dec). Signed
/// out a member is their year alone, with no details.
struct LibraryMenuPages: View {
    @Bindable var session: ProfileSession
    let signedIn: Bool
    let onSelect: (LibraryDestination) -> Void

    @Environment(LibraryNavigation.self) private var navigation
    @Environment(\.pose) private var pose

    var body: some View {
        // Every shelf's count rides on any shelf's answer; a row no answer
        // speaks for says nothing rather than a guess.
        let counts = session.library?.counts
        VStack(spacing: 0) {
            VStack(spacing: MenuRow.spacing) {
                ForEach(LibraryDestination.menu(signedIn: signedIn, counts: counts, shown: navigation.shown), id: \.self) { destination in
                    LibraryMenuRow(
                        destination: destination,
                        selected: navigation.shown == destination,
                        count: destination.shelf.flatMap { counts?.count(for: $0) }
                    ) {
                        onSelect(destination)
                    }
                }
            }
            if signedIn {
                LibraryIdentityDetails(session: session)
                    // The details' rule 24 under the last glyph's square,
                    // as far as their words are under the rule (owner, 19 Dec)
                    .padding(.top, Spacing.s24 - LibraryMenuRow.verticalInset(pose))
            }
        }
    }
}
