import Core
import SwiftUI

/// Signed-in member's own Profile tab (`You`). Owns a persistent `ProfileSession`
/// bound to `model.me?.username` so folding/switching sections preserves state.
struct YouScreen: View {
    @Binding var section: YouSection
    var onOpenSettings: () -> Void = {}

    @Environment(AppModel.self) private var model
    @State private var session: ProfileSession?

    init(section: Binding<YouSection> = .constant(.overview), onOpenSettings: @escaping () -> Void = {}) {
        self._section = section
        self.onOpenSettings = onOpenSettings
    }

    var body: some View {
        Group {
            if let session {
                ProfileShellView(session: session, section: $section, onOpenSettings: onOpenSettings)
                    // A new member signed in: a new shell, with its own overlays.
                    .id(ObjectIdentifier(session))
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: Spacing.s24) {
                        ProfileHeaderPlaceholder(
                            username: model.me?.username ?? "profile",
                            compact: section != .overview
                        )
                        ProfileSectionBar(selection: $section)
                    }
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, Spacing.s16)
                }
                .ignoresSafeArea(.keyboard)
                .background(Color(.ground))
            }
        }
        .onAppear { ensureSession() }
        .onChange(of: model.me?.username) { _, _ in ensureSession() }
    }

    private func ensureSession() {
        guard let username = model.me?.username, !username.isEmpty else {
            return
        }
        if session?.username != username.lowercased() {
            session = ProfileSession(username: username)
        }
    }
}
