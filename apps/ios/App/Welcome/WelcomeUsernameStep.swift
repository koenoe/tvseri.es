import Core
import SwiftUI

/// Step 4 (Username): reuses `UsernameField` and `UsernameChecker`, lets the
/// member cycle alternatives ("Another one"), and either keeps the generated
/// handle (`model.keepUsername()`) or saves the edited one (`model.saveProfile`).
struct WelcomeUsernameStep: View {
    let welcome: Welcome
    let session: WelcomeSession
    let action: WelcomeUsernameAction
    let onSaved: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.toastCenter) private var toast
    @State private var draft: ProfileDraft
    @State private var checker = UsernameChecker()
    @State private var altIndex = 0
    @State private var ownerID = UUID()
    @FocusState private var fieldFocused: Bool

    init(
        welcome: Welcome,
        session: WelcomeSession,
        action: WelcomeUsernameAction,
        onSaved: @escaping () -> Void
    ) {
        self.welcome = welcome
        self.session = session
        self.action = action
        self.onSaved = onSaved
        _draft = State(initialValue: ProfileDraft(name: "", username: welcome.username.current))
    }

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                WelcomeStepHead(
                    title: welcome.username.title,
                    bodyText: welcome.username.body
                )

                VStack(alignment: .leading, spacing: Spacing.s20) {
                    UsernameField(
                        username: $draft.username,
                        hint: hint,
                        address: welcome.username.address,
                        focus: $fieldFocused,
                        showLabel: false,
                        submitLabel: .continue,
                        style: .welcome,
                        onRetry: {
                            let name = draft.username
                            Task { await checker.recheck(name, model: model, oldLink: false) }
                        },
                        onSubmit: submit
                    )

                    FlowLayout(spacing: Spacing.s12, lineSpacing: Spacing.s8) {
                        if !welcome.username.alternatives.isEmpty {
                            Button {
                                pickAnother()
                            } label: {
                                CapsuleLabel(verbatim: welcome.username.another, glyph: .shuffle16, size: .sm)
                            }
                            .buttonStyle(.borderedCapsule(.sm))
                        }
                        Text(verbatim: welcome.username.rules)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .padding(WelcomeLayout.cardPadding(for: pose))
                .settingsCard()

                WelcomeProfilePreview(
                    welcome: welcome,
                    session: session,
                    handle: canSubmit ? draft.username : draft.savedUsername
                )
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.hidden)
        .scrollDismissesKeyboard(.interactively)
        .defaultScrollAnchor(.center, for: .alignment)
        .onAppear {
            let currentUsername = action.submittedUsername ?? model.me?.username
            if let currentUsername, draft.savedUsername == welcome.username.current {
                draft = ProfileDraft(name: model.me?.name ?? "", username: currentUsername)
            }
            action.register(owner: ownerID, submit: submit)
        }
        .onDisappear {
            action.unregister(owner: ownerID)
        }
        .task(id: draft.username) {
            await checker.checkDraft(draft, model: model, oldLink: false)
        }
        .onChange(of: canSubmit, initial: true) { action.disabled = !canSubmit }
        // Back while its save ran showed the new name as the member's;
        // refused, the server still has the old one
        .onChange(of: action.submittedUsername) { refused, submitted in
            guard submitted == nil, let refused, draft.savedUsername == refused else { return }
            let typed = draft.username
            draft = ProfileDraft(name: model.me?.name ?? "", username: model.me?.username ?? welcome.username.current)
            if typed != refused { draft.username = typed }
        }
    }

    private var hint: UsernameHint {
        checker.hint(for: draft)
    }

    private var canSubmit: Bool {
        if draft.username == draft.savedUsername { return true }
        return draft.canSave(hint: checker.current(draft))
    }

    private func pickAnother() {
        let pool = welcome.username.alternatives
        guard !pool.isEmpty else { return }
        var step = altIndex
        var candidate = pool[step % pool.count]
        if candidate == draft.username, pool.count > 1 {
            step += 1
            candidate = pool[step % pool.count]
        }
        draft.username = candidate
        altIndex = step + 1
    }

    private func submit() {
        guard canSubmit else { return }
        fieldFocused = false
        let chosen = draft.username
        let saved = draft.savedUsername
        let name = model.me?.name ?? draft.name
        let currentModel = model
        let currentToast = toast
        let currentAction = action
        let takenMessage = welcome.username.taken
        // Still on its way from the first Continue: this one only moves on
        let isBeingSaved = chosen == action.submittedUsername && chosen != model.me?.username
        if chosen != saved {
            currentAction.submittedUsername = chosen
        }
        onSaved()
        guard !isBeingSaved else { return }
        Task {
            if chosen == saved {
                await currentModel.keepUsername()
                return
            }
            let outcome = await currentModel.saveProfile(name: name, username: chosen)
            if outcome != .saved, currentAction.submittedUsername == chosen {
                currentAction.submittedUsername = nil
            }
            switch outcome {
            case .saved:
                break
            case .taken:
                currentToast?.show(takenMessage, isError: true)
            case .signedOut:
                currentToast?.showSignIn()
            case .invalid, .failed:
                currentToast?.show(String(localized: .saveFailed), isError: true)
            }
        }
    }
}
