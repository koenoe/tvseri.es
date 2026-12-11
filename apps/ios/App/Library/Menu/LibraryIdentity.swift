import Core
import SwiftUI

/// The compact identity at the head of the Library's menu, in the place of
/// the "Library" title: the handle and "N episodes · N finished". Your
/// Settings is the gear beside it in the menu (Edit profile is a section of
/// Settings); a member's Follow is their landing's toolbar item
/// (`LibraryProfileActions`). The menu makes it the way to the landing; the
/// title stays for VoiceOver on the column.
struct LibraryIdentity: View {
    @Bindable var session: ProfileSession

    var body: some View {
        ProfileSessionHeader(session: session, compact: true, pageInset: false)
            .recordsSnapshotFrame("library-identity")
    }
}
