import Core
import SwiftUI

/// The menu's body, shared by the sidebar or sliding menu (`LibraryMenu`)
/// and the identity pill's card (`LibraryIdentityCard`): the pages in the
/// web's tab order with glyphs and counts, the shown one marked; then,
/// after a rule, the identity's details (owner-approved, 11 Dec). Signed
/// out a member is their year alone, with no details.
struct LibraryMenuPages: View {
    @Bindable var session: ProfileSession
    let facts: LibraryMenuFacts
    let signedIn: Bool
    let onSelect: (LibraryDestination) -> Void

    @Environment(LibraryNavigation.self) private var navigation

    var body: some View {
        VStack(spacing: 0) {
            VStack(spacing: MenuRow.spacing) {
                ForEach(LibraryDestination.menu(signedIn: signedIn, counts: facts.counts, shown: navigation.shown), id: \.self) { destination in
                    LibraryMenuRow(
                        destination: destination,
                        selected: navigation.shown == destination,
                        count: facts.counts[destination]
                    ) {
                        onSelect(destination)
                    }
                }
            }
            if signedIn {
                LibraryIdentityDetails(session: session)
                    .padding(.top, Spacing.s16)
            }
        }
    }
}
