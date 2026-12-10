import Core
import SwiftUI

/// Your compact identity at the head of the Library's menu and root list,
/// in the place of the "Library" title (LIBRARY-STRUCTURE-10DEC): the
/// handle, "N episodes · N finished", Edit and Share. The sidebar is your
/// profile, as on the web; the title stays for VoiceOver on the column.
struct LibraryIdentity: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter

    var body: some View {
        ProfileSessionHeader(session: session, toast: toast, compact: true, pageInset: false)
            .recordsSnapshotFrame("library-identity")
    }
}
