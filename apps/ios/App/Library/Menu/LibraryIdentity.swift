import Core
import SwiftUI

/// The compact identity at the head of the Library's menu, in the place of
/// the "Library" title (LIBRARY-STRUCTURE-10DEC): the handle and "N
/// episodes · N finished" (Edit profile and Settings, or Follow, are toolbar
/// items, `LibraryProfileActions`). The menu makes it the way to the
/// landing; the title stays for VoiceOver on the column.
struct LibraryIdentity: View {
    @Bindable var session: ProfileSession

    var body: some View {
        ProfileSessionHeader(session: session, compact: true, pageInset: false)
            .recordsSnapshotFrame("library-identity")
    }
}
