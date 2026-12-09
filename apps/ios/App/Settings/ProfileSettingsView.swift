import Core
import SwiftUI

/// Settings' Profile: the name and username as the web's form edits them
/// (only a changed form saves, Undo saves the last values back), the
/// email it can't change, and the card visitors see, following the draft.
struct ProfileSettingsView: View {
    let identity: ProfileIdentity?
    let identityFailed: Bool
    /// The member's services, for the card's logos; nil until known.
    let services: [StreamingService]?

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @State private var draft: ProfileDraft?
    @State private var check: (draft: String, hint: UsernameCheck)?
    @State private var saving = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .profile), lede: String(localized: .profileLede))
            ProfileForm(
                draft: formDraft,
                email: model.me?.email,
                hint: hint,
                canSave: canSave,
                onSave: save,
                onCancel: { draft?.revert() }
            )
            .placeholderState(draft == nil)
            ProfilePreviewCard(
                username: draft?.username ?? model.me?.username,
                identity: identity,
                identityFailed: identityFailed,
                services: services ?? identity.map(Self.services)
            )
        }
        .onChange(of: model.me, initial: true) { _, me in adopt(me) }
        .task(id: draft?.username) { await checkDraft() }
    }

    // MARK: Form

    /// The form's binding: a placeholder member until the real one lands.
    private var formDraft: Binding<ProfileDraft> {
        Binding {
            draft ?? ProfileDraft(name: "Alex Example", username: "alex")
        } set: { next in
            guard draft != nil else { return }
            draft = next
        }
    }

    private var hint: ProfileForm.Hint {
        guard let draft else { return .pending }
        if let check, check.draft == draft.username { return .checked(check.hint) }
        if draft.username == draft.savedUsername { return .pending }
        return .checking(draft.username)
    }

    private var canSave: Bool {
        guard let draft, !saving else { return false }
        let current = check.flatMap { $0.draft == draft.username ? $0.hint : nil }
        return draft.canSave(hint: current)
    }

    /// A new member answer (a save, a refresh) fills an untouched form.
    private func adopt(_ me: Me?) {
        guard let me, draft?.isDirty != true else { return }
        draft = ProfileDraft(name: me.name ?? "", username: me.username)
    }

    /// The server's hint for what is typed, 300 ms after typing stops (the
    /// web form's wait); the saved username's at once.
    private func checkDraft() async {
        guard let draft, check?.draft != draft.username else { return }
        if draft.username != draft.savedUsername {
            do { try await Task.sleep(for: .milliseconds(300)) } catch { return }
        }
        await recheck(draft.username)
    }

    private func recheck(_ username: String) async {
        guard let hint = try? await model.checkUsername(username) else { return }
        check = (username, hint)
    }

    // MARK: Writes

    private func save() {
        guard let draft, canSave else { return }
        let before = (name: draft.savedName, username: draft.savedUsername)
        Task {
            guard await write(name: draft.name, username: draft.username) else { return }
            toast?.show(String(localized: .profileSaved), undoLabel: String(localized: .undo), undo: {
                _ = await write(name: before.name, username: before.username)
            })
        }
    }

    /// Saves and settles the form on the server's answer: taken asks for the
    /// hint that says so; any other refusal puts the form back as it was.
    private func write(name: String, username: String) async -> Bool {
        saving = true
        defer { saving = false }
        switch await model.saveProfile(name: name, username: username) {
        case .saved:
            let me = model.me
            draft?.saved(name: me?.name ?? name, username: me?.username ?? username)
            return true
        case .taken:
            await recheck(username)
            return false
        case .invalid, .failed:
            draft?.revert()
            toast?.show(String(localized: .saveFailed), isError: true)
            return false
        }
    }

    private static func services(_ identity: ProfileIdentity) -> [StreamingService] {
        identity.watchesOn.enumerated().map { index, icon in
            StreamingService(connection: nil, id: index, logo: icon.logo, name: icon.name)
        }
    }
}
