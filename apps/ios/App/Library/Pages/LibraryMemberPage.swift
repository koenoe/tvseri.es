import SwiftUI

/// A member's profile reached from Circle or Search. Until the pages agent's
/// view replaces this file it is the existing pushed profile.
struct LibraryMemberPage: View {
    let username: String

    var body: some View {
        MemberProfileScreen(username: username)
    }
}
