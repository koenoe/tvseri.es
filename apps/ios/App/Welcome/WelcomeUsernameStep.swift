import Core
import Observation
import SwiftUI

/// Bridges `WelcomeUsernameStep` with `WelcomeCover`'s floating primary button
/// so Continue stays in one consistent place across all five steps.
@MainActor
@Observable
final class WelcomeUsernameAction {
    var disabled = false
    /// Optimistically holds the username submitted in this Welcome run so
    /// navigating Back from Step 5 before `saveProfile` settles still shows it.
    @ObservationIgnored var submittedUsername: String?
    @ObservationIgnored private(set) var ownerID: UUID?
    @ObservationIgnored private var onSubmit: (() -> Void)?

    func register(owner: UUID, submit: @escaping () -> Void) {
        ownerID = owner
        onSubmit = submit
    }

    func unregister(owner: UUID) {
        guard ownerID == owner else { return }
        ownerID = nil
        onSubmit = nil
    }

    func triggerSubmit() {
        onSubmit?()
    }
}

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
    @State private var visibleHeight: CGFloat = 0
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
                        focus: $fieldFocused,
                        showLabel: false,
                        submitLabel: .continue,
                        onRetry: {
                            let name = draft.username
                            Task {
                                await checker.recheck(name, model: model, oldLink: false)
                                syncAction()
                            }
                        },
                        onSubmit: submit
                    )

                    FlowLayout(spacing: Spacing.s12, lineSpacing: Spacing.s8, alignment: .leading) {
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

                profilePreview
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, Spacing.s24)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity, minHeight: visibleHeight, alignment: .center)
        }
        .scrollEdgeEffectStyle(.soft, for: .top)
        .scrollEdgeEffectStyle(.soft, for: .bottom)
        .scrollIndicators(.hidden)
        .scrollDismissesKeyboard(.interactively)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
            visibleHeight = max(0, height)
        }
        .onAppear {
            let currentUsername = action.submittedUsername ?? model.me?.username
            if let currentUsername, draft.savedUsername == welcome.username.current {
                draft = ProfileDraft(name: model.me?.name ?? "", username: currentUsername)
            }
            action.register(owner: ownerID, submit: submit)
            syncAction()
        }
        .onDisappear {
            action.unregister(owner: ownerID)
        }
        .task(id: draft.username) {
            await checker.checkDraft(draft, model: model, oldLink: false)
            syncAction()
        }
        .onChange(of: draft.username) { _, _ in syncAction() }
    }

    private var hint: UsernameHint {
        checker.hint(for: draft)
    }

    private var profilePreview: some View {
        let tiles = session.answered.compactMap { session.tile($0) }.filter { $0.state != nil }
        let watching = tiles.count { $0.state?.kind == .watching }
        let caughtUp = tiles.count { $0.state?.isSeen == true }
        let watchlist = tiles.count { $0.state?.kind == .watchlist }
        let parts = [
            watching > 0 ? "\(watching) Watching" : nil,
            caughtUp > 0 ? "\(caughtUp) caught up" : nil,
            watchlist > 0 ? "\(watchlist) on Watchlist" : nil,
        ].compactMap { $0 }
        let shownHandle = canSubmit ? draft.username : draft.savedUsername

        return VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s6) {
                Text(verbatim: "@\(shownHandle)")
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                if parts.isEmpty {
                    Text(verbatim: "Nothing picked yet. Your profile starts empty and fills as you watch.")
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize(horizontal: false, vertical: true)
                } else {
                    Text(verbatim: parts.joined(separator: " · "))
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
            WelcomeProfileRail(tiles: tiles)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(WelcomeLayout.cardPadding(for: pose))
        .settingsCard()
    }

    private var canSubmit: Bool {
        if draft.username == draft.savedUsername { return true }
        return draft.canSave(hint: checker.current(draft))
    }

    private func syncAction() {
        action.disabled = !canSubmit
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
        if chosen != saved {
            currentAction.submittedUsername = chosen
        }
        onSaved()
        Task {
            if chosen == saved {
                await currentModel.keepUsername()
                return
            }
            switch await currentModel.saveProfile(name: name, username: chosen) {
            case .saved:
                break
            case .taken:
                if currentAction.submittedUsername == chosen {
                    currentAction.submittedUsername = nil
                }
                currentToast?.show("That username was just taken. Change it in Settings.", isError: true)
            case .signedOut:
                if currentAction.submittedUsername == chosen {
                    currentAction.submittedUsername = nil
                }
                currentToast?.showSignIn()
            case .invalid, .failed:
                if currentAction.submittedUsername == chosen {
                    currentAction.submittedUsername = nil
                }
                currentToast?.show(String(localized: .saveFailed), isError: true)
            }
        }
    }
}
