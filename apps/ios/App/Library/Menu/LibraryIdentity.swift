import Core
import SwiftUI

/// Your compact identity at the head of the Library's menu and root list,
/// in the place of the "Library" title (LIBRARY-STRUCTURE-10DEC): the
/// handle and "N episodes · N finished" (Edit and Share are toolbar
/// items, `LibraryProfileActions`). The sidebar is your
/// profile, as on the web; the title stays for VoiceOver on the column.
struct LibraryIdentity: View {
    @Bindable var session: ProfileSession

    var body: some View {
        ProfileSessionHeader(session: session, compact: true, pageInset: false)
            .recordsSnapshotFrame("library-identity")
    }
}
