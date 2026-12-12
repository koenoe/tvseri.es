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
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.settingsFormActions) private var formActions
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var draft: ProfileDraft?
    @State private var check: (draft: String, hint: UsernameCheck)?
    @State private var saving = false
    /// Usernames a save found taken (409): "taken" even when the recheck fails.
    @State private var taken: Set<String> = []

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .profile), lede: String(localized: .profileLede))
            if draft == nil && data.meFailed {
                RetryLine(message: .profileUnavailable) {
                    await data.loadMe(model)
                }
            } else {
                form
            }
            ProfilePreviewCard(
                username: draft?.username ?? model.me?.username,
                identity: identity,
                identityFailed: identityFailed,
                services: services ?? identity.map(Self.services)
            )
        }
        .onChange(of: model.me, initial: true) { _, me in adopt(me) }
        .task(id: draft?.username) { await checkDraft() }
        // Save and Cancel are the header's (ST4).
        .onChange(of: headerState, initial: true) { _, state in publish(state) }
        .onDisappear { formActions?.clear() }
    }

    /// What the header's Save and Cancel show.
    private struct HeaderState: Equatable {
        let hasForm: Bool
        let canSave: Bool
        let dirty: Bool
    }

    private var headerState: HeaderState {
        HeaderState(
            hasForm: !(draft == nil && data.meFailed),
            canSave: canSave,
            dirty: draft?.isDirty == true
        )
    }

    /// Save only while the form has changes: after a save it has none, and
    /// the button leaves (`SettingsFormActions.runSave`).
    private func publish(_ state: HeaderState) {
        let confirm: SettingsFormActions.Save? = state.hasForm && state.dirty
            ? SettingsFormActions.Save(enabled: state.canSave, action: self.save)
            : nil
        let cancel: (@MainActor () -> Void)? = state.dirty ? revert : nil
        formActions?.show(save: confirm, cancel: cancel)
    }

    private func revert() {
        draft?.revert()
    }

    // MARK: Form

    private var form: some View {
        ProfileForm(
            draft: formDraft,
            email: model.me?.email,
            hint: hint,
            onSave: { formActions?.runSave(reduceMotion: reduceMotion) }
        )
        .placeholderState(draft == nil)
    }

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
        if let local = draft.localHint(taken: taken) { return .checked(local) }
        if let check, check.draft == draft.username { return .checked(check.hint) }
        return .checking(draft.username)
    }

    private var canSave: Bool {
        guard let draft, !saving else { return false }
        let current = draft.localHint(taken: taken) ?? check.flatMap { $0.draft == draft.username ? $0.hint : nil }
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

    private func save() async -> Bool {
        guard let draft, canSave else { return false }
        let before = (name: draft.savedName, username: draft.savedUsername)
        guard await write(name: draft.name, username: draft.username) else { return false }
        toast?.show(String(localized: .profileSaved), undoLabel: String(localized: .undo), undo: {
            _ = await write(name: before.name, username: before.username)
        })
        return true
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
            taken.insert(username)
            await recheck(username)
            return false
        case .signedOut:
            toast?.showSignIn()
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
