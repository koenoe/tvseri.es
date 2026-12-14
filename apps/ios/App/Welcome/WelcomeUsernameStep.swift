import Core
import Observation
import SwiftUI

/// Bridges `WelcomeUsernameStep` with `WelcomeCover`'s floating primary button
/// so Continue stays in one consistent place across all five steps.
@MainActor
@Observable
final class WelcomeUsernameAction {
    var disabled = false
    var saving = false
    @ObservationIgnored var onSubmit: (() -> Void)?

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
    @Environment(\.toastCenter) private var toast
    @State private var draft: ProfileDraft
    @State private var checker = UsernameChecker()
    @State private var altIndex = 0
    @State private var saving = false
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
        GeometryReader { proxy in
            ScrollView {
                VStack(spacing: Spacing.s24) {
                    WelcomeStepHead(
                        title: welcome.username.title,
                        bodyText: welcome.username.body,
                        stepIndex: session.flow.index,
                        stepTotal: session.flow.steps.count,
                        stepLabel: session.flow.stepLabel ?? ""
                    )

                    VStack(alignment: .leading, spacing: Spacing.s16) {
                        UsernameField(
                            username: $draft.username,
                            hint: hint,
                            focus: $fieldFocused,
                            submitLabel: .continue,
                            onSubmit: submit
                        )

                        VStack(alignment: .leading, spacing: Spacing.s12) {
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
                    .padding(Spacing.cardPad)
                    .settingsCard()

                    profilePreview
                }
                .padding(.horizontal, Spacing.page)
                .padding(.top, pose == .closed ? Spacing.s16 : 52)
                .padding(.bottom, Spacing.s16)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity, minHeight: proxy.size.height, alignment: .center)
            }
            .scrollEdgeEffectStyle(.soft, for: .top)
            .scrollEdgeEffectStyle(.soft, for: .bottom)
            .scrollIndicators(.hidden)
            .scrollDismissesKeyboard(.interactively)
        }
        .onAppear {
            if let me = model.me, draft.savedUsername == welcome.username.current {
                draft = ProfileDraft(name: me.name ?? "", username: me.username)
            }
            action.onSubmit = submit
            syncAction()
        }
        .onDisappear {
            action.onSubmit = nil
        }
        .task(id: draft.username) {
            await checker.checkDraft(draft, model: model)
            syncAction()
        }
        .onChange(of: draft.username) { _, _ in syncAction() }
        .onChange(of: saving) { _, _ in syncAction() }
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

        return VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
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
        .padding(Spacing.cardPad)
        .settingsCard()
    }

    private var canSubmit: Bool {
        guard !saving else { return false }
        if draft.username == draft.savedUsername { return true }
        return draft.canSave(hint: checker.current(draft))
    }

    private func syncAction() {
        action.disabled = !canSubmit
        action.saving = saving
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
        saving = true
        syncAction()
        Task {
            defer {
                saving = false
                syncAction()
            }
            if draft.username == draft.savedUsername {
                await model.keepUsername()
                onSaved()
                return
            }
            let name = model.me?.name ?? draft.name
            switch await model.saveProfile(name: name, username: draft.username) {
            case .saved:
                onSaved()
            case .taken:
                await checker.markTaken(draft.username, model: model)
                syncAction()
            case .signedOut:
                toast?.showSignIn()
            case .invalid, .failed:
                toast?.show(String(localized: .saveFailed), isError: true)
            }
        }
    }
}
