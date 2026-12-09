import Core
import SwiftUI

/// Pushed visitor/member profile screen (`MemberRoute`), with its own isolated
/// `ProfileSession` per navigation push and a trailing `ShareLink`.
struct MemberProfileScreen: View {
    let username: String
    @State private var section: YouSection
    @State private var session: ProfileSession

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility

    init(username: String, initialSection: YouSection = .overview) {
        self.username = username
        self._section = State(initialValue: initialSection)
        self._session = State(initialValue: ProfileSession(username: username))
    }

    var body: some View {
        ProfileShellView(session: session, section: $section)
            .navigationTitle("@\(session.username)")
            .toolbarTitleDisplayMode(.inline)
            .toolbar {
                if let url = model.webURL("/u/\(session.username)") {
                    ToolbarItem(placement: .topBarTrailing) {
                        ShareLink(item: url) {
                            Label(.share, glyph: .share22, bold: legibility == .bold)
                        }
                    }
                }
            }
    }
}
