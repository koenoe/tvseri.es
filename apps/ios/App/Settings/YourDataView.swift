import Core
import SwiftUI

/// Your data: the member's numbers, then account deletion, as the web's
/// settings page (App Store 5.1.1(v)). The card's button asks first in an
/// alert where the member types their username, as the web's dialog; the
/// account goes only when it matches.
struct YourDataView: View {
    /// The member's episodes, for the alert's count; nil until known.
    let episodes: Int?
    let data: SettingsData

    @Environment(AppModel.self) private var model
    @State private var isConfirming = false
    @State private var typed = ""
    @State private var isDeleting = false
    /// Never `.deleted`
    @State private var refusal: AppModel.DeleteOutcome?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: String(localized: .yourData), lede: String(localized: .yourDataLede))
            stats
            VStack(alignment: .leading, spacing: Spacing.s8) {
                DeleteAccountCard(isDeleting: isDeleting) { isConfirming = true }
                if let refusal {
                    Text(refusal == .mismatch ? .deleteMismatch : .deleteFailed)
                        .kitFont(.caption)
                        .foregroundStyle(Color(.danger))
                }
            }
        }
        .alert(Text(.deleteAccountTitle), isPresented: $isConfirming) {
            TextField(text: $typed) {
                // Without the member, never "Type  to confirm".
                if username.isEmpty {
                    Text(.typeUsernameToConfirm)
                } else {
                    Text(.typeToConfirm(username))
                }
            }
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            Button(role: .destructive, action: delete) {
                Text(.deleteMyAccount)
            }
            .disabled(!matches)
            Button(role: .cancel) {
                typed = ""
            } label: {
                Text(.cancel)
            }
        } message: {
            if let episodes, episodes > 0 {
                Text(.deleteAccountMessageCounted(ProfileIdentity.episodes(episodes)))
            } else {
                Text(.deleteAccountMessage)
            }
        }
    }

    /// The numbers fail on their own: the delete card never waits on them.
    @ViewBuilder
    private var stats: some View {
        if let counts = data.counts {
            YourDataStats(counts: counts)
                .recordsSnapshotFrame("settings-stats")
        } else if data.countsFailure != nil {
            RetryLine(message: "\(String(localized: .yourData)) didn’t load.") {
                await data.loadCounts(model)
            }
        } else {
            YourDataStats(counts: .placeholder)
                .recordsSnapshotFrame("settings-stats")
                .placeholderState()
        }
    }

    private var username: String { model.me?.username ?? "" }

    /// The web's rule: the typed name must be the member's own. Without the
    /// member loaded, the server decides.
    private var matches: Bool {
        let name = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        return !name.isEmpty && (model.me == nil || name == username)
    }

    private func delete() {
        let confirm = typed
        typed = ""
        isDeleting = true
        refusal = nil
        Task {
            let outcome = await model.deleteAccount(confirm: confirm)
            isDeleting = false
            if outcome != .deleted {
                refusal = outcome
                AccessibilityNotification.Announcement(String(localized: outcome == .mismatch ? .deleteMismatch : .deleteFailed)).post()
            }
        }
    }
}
