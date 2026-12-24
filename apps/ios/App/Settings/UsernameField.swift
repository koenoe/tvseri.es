import Core
import SwiftUI

/// What the username field shows under it (Settings' Profile and the
/// welcome's username step).
enum UsernameHint: Equatable {
    /// The saved username's hint is still to come.
    case pending
    /// A new username, while the server checks it.
    case checking(String)
    /// The availability check couldn't complete (network/server failure).
    case failed(String)
    case checked(UsernameCheck)
}

/// The server's word on a typed username, 300 ms after typing stops (the
/// web form's wait), and the names a save found taken: Settings' Profile
/// and the welcome's username step check the same way.
@MainActor
@Observable
final class UsernameChecker {
    private(set) var check: (draft: String, hint: UsernameCheck)?
    /// The username whose latest availability check failed (non-cancellation error).
    private(set) var failedUsername: String?
    /// Usernames a save found taken (409): "taken" even when the recheck fails.
    private(set) var taken: Set<String> = []

    func hint(for draft: ProfileDraft?) -> UsernameHint {
        guard let draft else { return .pending }
        if let local = draft.localHint(taken: taken) { return .checked(local) }
        if let check, check.draft == draft.username { return .checked(check.hint) }
        if failedUsername == draft.username { return .failed(draft.username) }
        return .checking(draft.username)
    }

    /// The hint `draft` can be saved on: the local rule's, else the server's
    /// for this very username; nil while it checks or when checking failed.
    func current(_ draft: ProfileDraft) -> UsernameCheck? {
        draft.localHint(taken: taken) ?? check.flatMap { $0.draft == draft.username ? $0.hint : nil }
    }

    /// Asks the server about what is typed; the saved username has its
    /// words already (`localHint`).
    func checkDraft(_ draft: ProfileDraft?, model: AppModel, oldLink: Bool = true) async {
        guard let draft, draft.username != draft.savedUsername, check?.draft != draft.username else { return }
        do { try await Task.sleep(for: .milliseconds(300)) } catch { return }
        await recheck(draft.username, model: model, oldLink: oldLink)
    }

    func recheck(_ username: String, model: AppModel, oldLink: Bool = true) async {
        if failedUsername == username {
            failedUsername = nil
        }
        do throws(LoadError) {
            let hint = try await model.checkUsername(username, oldLink: oldLink)
            failedUsername = nil
            check = (username, hint)
        } catch {
            guard !error.isCancellation, !Task.isCancelled else { return }
            failedUsername = username
        }
    }

    /// A save found `username` taken: say so, and ask the server again.
    func markTaken(_ username: String, model: AppModel, oldLink: Bool = true) async {
        taken.insert(username)
        await recheck(username, model: model, oldLink: oldLink)
    }
}

/// The username field under its link, with the server's hint below it.
struct UsernameField: View {
    @Binding var username: String
    let hint: UsernameHint
    /// The profile's address before the field: the welcome's comes from the
    /// server (`username.address`); Settings' Profile has no answer of its
    /// own to carry it and keeps the site's.
    var address = "tvseri.es/u/"

    var focus: FocusState<Bool>.Binding
    var showLabel = true
    var submitLabel: SubmitLabel = .done
    /// Settings' quiet field by default; the welcome's step opts in.
    var style: SettingsFieldStyle = .settings
    var onRetry: (() -> Void)? = nil
    let onSubmit: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            SettingsTextField(label: String(localized: .fieldUsername), showLabel: showLabel, invalid: isRefused, focused: focus.wrappedValue, style: style) {
                Text(verbatim: address)
                    .foregroundStyle(.white.opacity(0.6))
                    .accessibilityHidden(true)
                TextField(String(localized: .fieldUsername), text: $username)
                    .textContentType(.username)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .focused(focus)
                    .submitLabel(submitLabel)
                    .onSubmit(onSubmit)
                    .accessibilityHint(Text(verbatim: hintText ?? ""))
            }
            hintLine
        }
        // The API's limit (`ProfileInputSchema`).
        .onChange(of: username) { _, value in
            if value.count > 128 { username = String(value.prefix(128)) }
        }
    }

    @ViewBuilder
    private var hintLine: some View {
        switch hint {
        case .pending:
            GhostLine(.caption, width: .points(200))
                .ghostPulse()
        case .failed:
            HStack(spacing: Spacing.s8) {
                SettingsFieldNote(text: hintText ?? "", tone: .bad, style: style)
                if let onRetry {
                    Button(action: onRetry) {
                        Text(.tryAgain)
                            .kitFont(.caption, weight: .medium)
                            .foregroundStyle(.white.opacity(0.85))
                            .underline(true, color: .white.opacity(0.35))
                            .padding(.vertical, Spacing.s4)
                            .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                }
            }
            .accessibilityAddTraits(.updatesFrequently)
        case .checking, .checked:
            SettingsFieldNote(text: hintText ?? "", tone: tone, style: style)
                .accessibilityAddTraits(.updatesFrequently)
        }
    }

    private var hintText: String? {
        switch hint {
        case .pending: nil
        case let .checking(username): String(localized: .checkingUsername(username))
        case .failed: "Couldn’t check that username right now."
        case let .checked(check): check.message
        }
    }

    private var tone: SettingsFieldNote.UsernameTone {
        switch hint {
        case .pending: .neutral
        case .checking: .checking
        case .failed: .bad
        case let .checked(check):
            switch check.tone {
            case .bad: .bad
            case .ok: .ok
            case .neutral, .unknown: .neutral
            }
        }
    }

    private var isRefused: Bool {
        if case let .checked(check) = hint { return !check.canSave }
        return false
    }
}
