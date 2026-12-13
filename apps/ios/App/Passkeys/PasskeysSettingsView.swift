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

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .passkeys), lede: String(localized: .passkeysLede))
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
            Button(role: .destructive) { remove(passkey) } label: { Text(.removePasskeyConfirm) }
        } message: { _ in
            Text(.removePasskeyMessage)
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
        } else if data.passkeysFailed {
            RetryLine(message: .passkeysUnavailable) {
                await data.loadPasskeys(model)
            }
        } else {
            passkeys(Self.placeholder)
                .placeholderState()
                .allowsHitTesting(false)
        }
    }

    private func passkeys(_ list: Passkeys) -> some View {
        let now = Date.now
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            if list.passkeys.isEmpty {
                PasskeysEmptyCard()
            }
            ForEach(list.passkeys) { passkey in
                PasskeyRow(passkey: passkey, now: now) {
                    name = passkey.name
                    renaming = passkey
                    isRenaming = true
                } onRemove: {
                    removing = passkey
                    isRemoving = true
                }
            }
            AddPasskeyCard(canAdd: list.canAdd, isAdding: isAdding, onAdd: add)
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
            switch outcome {
            case let .added(list):
                data.passkeys = list
                toast?.show(String(localized: .passkeyAdded), isError: false)
            case .cancelled:
                break
            case .alreadyAdded:
                toast?.show(String(localized: .passkeyAlreadyAdded), isError: true)
            case .limit:
                toast?.show(String(localized: .passkeyLimitLine), isError: true)
                await data.loadPasskeys(model)
            case .notVerified:
                toast?.show(String(localized: .passkeyNotVerified), isError: true)
            case .signedOut:
                toast?.showSignIn()
            case .failed:
                toast?.show(String(localized: .passkeyAddFailed), isError: true)
            }
        }
    }

    private func rename(_ passkey: Passkey) {
        let typed = name
        Task {
            switch await model.renamePasskey(passkey.id, to: typed) {
            case let .changed(list):
                data.passkeys = list
                toast?.show(String(localized: .passkeyRenamed), isError: false)
            case .gone:
                toast?.show(String(localized: .passkeyGone), isError: true)
                await data.loadPasskeys(model)
            case .signedOut:
                toast?.showSignIn()
            case .failed:
                toast?.show(String(localized: .passkeyRenameFailed), isError: true)
            }
        }
    }

    /// A passkey already gone (removed on another device) leaves the list
    /// too, as the removal wanted (the web's).
    private func remove(_ passkey: Passkey) {
        Task {
            switch await model.removePasskey(passkey.id) {
            case let .changed(list):
                data.passkeys = list
                toast?.show(String(localized: .passkeyRemoved), isError: false)
            case .gone:
                toast?.show(String(localized: .passkeyRemoved), isError: false)
                await data.loadPasskeys(model)
            case .signedOut:
                toast?.showSignIn()
            case .failed:
                toast?.show(String(localized: .passkeyRemoveFailed), isError: true)
            }
        }
    }

    /// The loading page: two passkeys' boxes and the Add card.
    private static let placeholder = Passkeys(canAdd: true, offer: false, passkeys: [
        Passkey(id: "a", name: "iPhone", createdAt: "2026-01-01T00:00:00.000Z", lastUsedAt: "2026-01-02T00:00:00.000Z"),
        Passkey(id: "b", name: "Mac", createdAt: "2026-01-01T00:00:00.000Z", lastUsedAt: nil),
    ])
}
