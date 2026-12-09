import Core
import SwiftUI

/// Your data: account deletion, as the web's settings page. The row asks
/// first in an alert where the member types their username, as the web's
/// dialog; the account goes only when it matches.
struct YourDataView: View {
    var transparentBackground = false
    var inCard = false

    @Environment(AppModel.self) private var model
    @State private var isConfirming = false
    @State private var typed = ""
    @State private var isDeleting = false
    @State private var refusal: AppModel.DeleteOutcome?

    var body: some View {
        List {
            Section {
                Button { isConfirming = true } label: {
                    HStack(spacing: Spacing.s12) {
                        Circle()
                            .fill(Color(.danger))
                            .frame(width: 8, height: 8)
                            .accessibilityHidden(true)
                        Text(.deleteMyAccount)
                            .foregroundStyle(.white)
                        Spacer()
                        if isDeleting {
                            ProgressView()
                                .accessibilityLabel(Text(.deletingAccount))
                        }
                    }
                }
                .disabled(isDeleting)
                .alert(Text(.deleteAccountTitle), isPresented: $isConfirming) {
                    TextField(text: $typed) {
                        Text(.typeToConfirm(username))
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
                    Text(.deleteAccountMessage)
                }
            } header: {
                Text(.deleteAccount)
            } footer: {
                footer
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(transparentBackground ? .hidden : .automatic)
        .modifier(YourDataNavChrome(inCard: inCard))
    }

    private var username: String { model.me?.username ?? "" }

    /// The web's rule: the typed name must be the member's own. Without the
    /// member loaded, the server decides.
    private var matches: Bool {
        let name = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        return !name.isEmpty && (model.me == nil || name == username)
    }

    @ViewBuilder private var footer: some View {
        switch refusal {
        case .mismatch:
            Text(.deleteMismatch).foregroundStyle(Color(.danger))
        case .failed:
            Text(.deleteFailed).foregroundStyle(Color(.danger))
        case .deleted, nil:
            Text(.deleteAccountFooter)
        }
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

private struct YourDataNavChrome: ViewModifier {
    let inCard: Bool

    func body(content: Content) -> some View {
        if inCard {
            content
        } else {
            content
                .containerBackground(.clear, for: .navigation)
                .navigationTitle(Text(.yourData))
        }
    }
}
