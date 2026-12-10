import Core
import SwiftUI

/// A member's page (`MemberRoute`), the same whatever tab pushed it, with its own isolated
/// `ProfileSession` per navigation push and a trailing `ShareLink`.
struct MemberProfileScreen: View {
    let username: String
    @State private var section: YouSection
    @State private var session: ProfileSession

    init(username: String, initialSection: YouSection = .overview) {
        self.username = username
        self._section = State(initialValue: initialSection)
        self._session = State(initialValue: ProfileSession(username: username))
    }

    var body: some View {
        ProfileShellView(session: session, section: $section)
            .navigationTitle("@\(session.username)")
            .toolbarTitleDisplayMode(.inline)
            .profileShareToolbar(username: session.username)
    }
}
