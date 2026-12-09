import Core
import SwiftUI

/// Profile's fields and buttons (the board's `st-f` stack): Name, Username
/// under its link and the server's hint, the email it signs in with, then
/// Save changes, with Cancel while anything is changed.
struct ProfileForm: View {
    enum Hint: Equatable {
        /// The saved username's hint is still to come.
        case pending
        /// A new username, while the server checks it.
        case checking(String)
        case checked(UsernameCheck)
    }

    @Binding var draft: ProfileDraft
    let email: String?
    let hint: Hint
    let canSave: Bool
    let onSave: () -> Void
    let onCancel: () -> Void

    @FocusState private var focus: Field?

    private enum Field {
        case name, username
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                SettingsTextField(label: String(localized: .fieldName), focused: focus == .name) {
                    TextField(String(localized: .fieldName), text: $draft.name)
                        .textContentType(.name)
                        .focused($focus, equals: .name)
                        .submitLabel(.next)
                        .onSubmit { focus = .username }
                }
                SettingsFieldNote(text: String(localized: .fieldNameNote))
            }
            VStack(alignment: .leading, spacing: Spacing.s8) {
                SettingsTextField(label: String(localized: .fieldUsername), invalid: isRefused, focused: focus == .username) {
                    Text(verbatim: "tvseri.es/u/")
                        .foregroundStyle(.white.opacity(0.6))
                        .accessibilityHidden(true)
                    TextField(String(localized: .fieldUsername), text: $draft.username)
                        .textContentType(.username)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focus, equals: .username)
                        .submitLabel(.done)
                        .onSubmit(onSave)
                        .accessibilityHint(Text(verbatim: hintText ?? ""))
                }
                hintLine
            }
            VStack(alignment: .leading, spacing: Spacing.s8) {
                SettingsTextField(label: String(localized: .fieldEmail)) {
                    GlyphIcon(glyph: .lock16)
                        .accessibilityHidden(true)
                    Text(verbatim: email ?? "—")
                        .lineLimit(1)
                        .truncationMode(.middle)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .foregroundStyle(.white.opacity(0.6))
                .accessibilityElement(children: .combine)
                .accessibilityLabel(Text(.fieldEmail))
                .accessibilityValue(Text(verbatim: email ?? ""))
                SettingsFieldNote(text: String(localized: .fieldEmailNote))
            }
            buttons
        }
        .onChange(of: draft.name) { _, name in clamp(\.name, name) }
        .onChange(of: draft.username) { _, username in clamp(\.username, username) }
    }

    @ViewBuilder
    private var hintLine: some View {
        switch hint {
        case .pending:
            GhostLine(.caption, width: .points(200))
                .ghostPulse()
        case .checking, .checked:
            SettingsFieldNote(text: hintText ?? "", tone: tone)
                .accessibilityAddTraits(.updatesFrequently)
        }
    }

    private var buttons: some View {
        HStack(spacing: Spacing.s8) {
            Button(action: onSave) {
                Text(draft.isDirty ? .saveChanges : .savedForm)
            }
            .buttonStyle(.primaryCapsule(.md))
            .disabled(!canSave)
            if draft.isDirty {
                Button(action: onCancel) {
                    Text(.cancel)
                }
                .buttonStyle(.borderedCapsule(.md, leadingIcon: false))
            }
        }
    }

    private var hintText: String? {
        switch hint {
        case .pending: nil
        case let .checking(username): String(localized: .checkingUsername(username))
        case let .checked(check): check.message
        }
    }

    private var tone: SettingsFieldNote.UsernameTone {
        guard case let .checked(check) = hint else { return .neutral }
        return switch check.tone {
        case .bad: .bad
        case .ok: .ok
        case .neutral, .unknown: .neutral
        }
    }

    private var isRefused: Bool {
        if case let .checked(check) = hint { return !check.canSave }
        return false
    }

    /// The API's limit for both fields (`ProfileInputSchema`).
    private func clamp(_ field: WritableKeyPath<ProfileDraft, String>, _ value: String) {
        guard value.count > 128 else { return }
        draft[keyPath: field] = String(value.prefix(128))
    }
}
