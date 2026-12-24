import AuthenticationServices
import Core
import SwiftUI
import UIKit

/// Settings' Passkeys: the member's passkeys, newest first, each with its
/// Rename and Remove, and the Add card, which makes one with the platform's
/// sheet, named after the device. Painted from the answer kept on the
/// device; every change answers the whole list, which replaces it.
struct PasskeysSettingsView: View {
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @State private var isAdding = false
    @State private var renaming: Passkey?
    @State private var isRenaming = false
    @State private var name = ""
    @State private var removing: Passkey?
    @State private var isRemoving = false

    /// The web's words, from the last answer.
    private var words: PasskeyWords? { data.passkeys?.words }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .passkeys), lede: words?.lede ?? String(localized: .passkeysLede))
            content
        }
        .alert(Text(.renamePasskeyTitle), isPresented: $isRenaming, presenting: renaming) { passkey in
            TextField(text: $name) { Text(.fieldName) }
                .textInputAutocapitalization(.words)
            Button(role: .cancel) {} label: { Text(.cancel) }
            Button { rename(passkey) } label: { Text(.save) }
                .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
        .confirmationDialog(Text(.removePasskeyTitle(removing?.name ?? "")), isPresented: $isRemoving, titleVisibility: .visible, presenting: removing) { passkey in
            if let words {
                Button(role: .destructive) { remove(passkey) } label: { Text(verbatim: words.remove.confirm) }
            }
        } message: { _ in
            if let words { Text(verbatim: words.remove.message) }
        }
        .task { await data.loadPasskeys(model) }
        .onChange(of: name) { _, typed in
            guard typed.count > AppModel.passkeyNameLimit else { return }
            name = String(typed.prefix(AppModel.passkeyNameLimit))
        }
    }

    @ViewBuilder
    private var content: some View {
        if let list = data.passkeys {
            passkeys(list)
        } else if data.passkeysFailure != nil {
            RetryLine(message: .passkeysUnavailable) {
                await data.loadPasskeys(model)
            }
        } else {
            placeholder
                .placeholderState()
                .allowsHitTesting(false)
        }
    }

    private func passkeys(_ list: Passkeys) -> some View {
        let words = list.words
        return page(list.passkeys, dates: words.dates, add: words.add, canAdd: list.canAdd) {
            if list.passkeys.isEmpty {
                PasskeysEmptyCard(words: words.empty)
            }
        }
    }

    /// The loading page: two passkeys' boxes and the Add card, in words that
    /// give them their size.
    private var placeholder: some View {
        page([
            Passkey(id: "a", name: "iPhone", createdAt: "2026-01-01T00:00:00.000Z", lastUsedAt: "2026-01-02T00:00:00.000Z"),
            Passkey(id: "b", name: "Mac", createdAt: "2026-01-01T00:00:00.000Z", lastUsedAt: nil),
        ], dates: .fallback, add: PasskeyWords.Add(
            action: String(localized: .addPasskeyButton),
            limit: "",
            line: String(localized: .addPasskeyLine),
            title: String(localized: .addPasskey)
        ), canAdd: true) {}
    }

    private func page(
        _ passkeys: [Passkey],
        dates: PasskeyWords.Dates,
        add words: PasskeyWords.Add,
        canAdd: Bool,
        @ViewBuilder empty: () -> some View
    ) -> some View {
        let now = Date.now
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            empty()
            ForEach(passkeys) { passkey in
                PasskeyRow(passkey: passkey, now: now, dates: dates) {
                    name = passkey.name
                    renaming = passkey
                    isRenaming = true
                } onRemove: {
                    removing = passkey
                    isRemoving = true
                }
            }
            AddPasskeyCard(canAdd: canAdd, isAdding: isAdding, words: words, onAdd: add)
                .padding(.top, Spacing.s16)
        }
        .recordsSnapshotFrame("settings-passkeys")
    }

    // MARK: Changes

    private func add() {
        isAdding = true
        Task {
            let outcome = await model.addPasskey(name: UIDevice.current.model, through: PasskeySheets.register)
            isAdding = false
            guard let words else { return }
            switch outcome {
            case let .added(list):
                data.passkeys = list
                toast?.show(words.done.add, isError: false)
            case .cancelled:
                break
            case .alreadyAdded:
                toast?.show(words.errors.alreadyAdded, isError: true)
            case .limit:
                toast?.show(words.add.limit, isError: true)
                await data.loadPasskeys(model)
            case .notVerified:
                toast?.show(words.errors.notVerified, isError: true)
            case .reauthRequired:
                toast?.show(words.errors.reauth, isError: true, undoLabel: words.reauthAction, undo: {
                    await signInAgainThenAdd()
                })
            case .signedOut:
                toast?.showSignIn()
            case .failed:
                toast?.show(words.errors.addFailed, isError: true)
            }
        }
    }

    /// Adding one wants a sign-in from the last ten minutes (403
    /// `ReauthRequired`): signed in already, so not the shell's sign-in card
    /// (it is for a signed-out viewer, and would leave Settings), but the
    /// auth server's sheet over this page, a fresh private session, then the
    /// add again (`AppModel.signInAgain`).
    private func signInAgainThenAdd() async {
        switch await model.signInAgain() {
        case .signedInAgain:
            add()
        case let .failed(error):
            toast?.show(String(localized: error.message), isError: true)
        case .cancelled, .otherAccount:
            break
        }
    }

    private func rename(_ passkey: Passkey) {
        let typed = name
        Task {
            guard let words else { return }
            switch await model.renamePasskey(passkey.id, to: typed) {
            case let .changed(list):
                data.passkeys = list
                toast?.show(words.done.rename, isError: false)
            case .gone:
                toast?.show(words.errors.gone, isError: true)
                await data.loadPasskeys(model)
            case .signedOut:
                toast?.showSignIn()
            case .failed:
                toast?.show(words.errors.renameFailed, isError: true)
            }
        }
    }

    /// A passkey already gone (removed on another device) leaves the list
    /// too, as the removal wanted (the web's).
    private func remove(_ passkey: Passkey) {
        Task {
            guard let words else { return }
            switch await model.removePasskey(passkey.id) {
            case let .changed(list):
                data.passkeys = list
                toast?.show(words.done.remove, isError: false)
            case .gone:
                toast?.show(words.done.remove, isError: false)
                await data.loadPasskeys(model)
            case .signedOut:
                toast?.showSignIn()
            case .failed:
                toast?.show(words.errors.removeFailed, isError: true)
            }
        }
    }
}
