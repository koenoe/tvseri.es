import Core
import SwiftUI

/// Profile's fields (the board's `st-f` stack): Name, Username under its
/// link and the server's hint, and the email it signs in with. Save and
/// Cancel are Settings' header's (ACTION-AUDIT ST4); the keyboard's Done on
/// Username still saves.
struct ProfileForm: View {
    typealias Hint = UsernameHint

    @Binding var draft: ProfileDraft
    let email: String?
    let hint: Hint
    var onRetryUsername: (() -> Void)? = nil
    let onSave: () -> Void

    @FocusState private var nameFocused: Bool
    @FocusState private var usernameFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s8) {
                SettingsTextField(label: String(localized: .fieldName), focused: nameFocused) {
                    TextField(String(localized: .fieldName), text: $draft.name)
                        .textContentType(.name)
                        .focused($nameFocused)
                        .submitLabel(.next)
                        .onSubmit { usernameFocused = true }
                }
                SettingsFieldNote(text: String(localized: .fieldNameNote))
            }
            UsernameField(username: $draft.username, hint: hint, focus: $usernameFocused, onRetry: onRetryUsername, onSubmit: onSave)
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
        }
        .onChange(of: draft.name) { _, name in clamp(\.name, name) }
    }

    /// The API's limit (`ProfileInputSchema`; the username's is its field's).
    private func clamp(_ field: WritableKeyPath<ProfileDraft, String>, _ value: String) {
        guard value.count > 128 else { return }
        draft[keyPath: field] = String(value.prefix(128))
    }
}
