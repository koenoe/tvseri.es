import Core
import SwiftUI

/// One of the server's steps.
struct WelcomeStepContent: View {
    let part: SetupPart?
    let welcome: Welcome
    let run: WelcomeRun
    let onAdvance: () -> Void
    let onFocusArt: (WelcomeArt) -> Void

    @Environment(AppModel.self) private var model

    private var session: WelcomeSession { run.session }

    var body: some View {
        switch part {
        case .services:
            WelcomeServicesStep(welcome: welcome, session: session, settingsData: run.settings, editor: run.servicesEditor)
        case .watching:
            grid(.watching)
        case .watched:
            grid(.watched)
        case .username:
            WelcomeUsernameStep(welcome: welcome, session: session, action: run.usernameAction, onSaved: onAdvance)
        case .history:
            WelcomeHistoryStep(welcome: welcome, data: run.settings)
        case .unknown, nil:
            Color.clear
        }
    }

    private func grid(_ part: SetupPart) -> WelcomeGridStep {
        WelcomeGridStep(
            part: part,
            welcome: welcome,
            session: session,
            search: run.search,
            onFocusArt: { onFocusArt(WelcomeArt(backdrop: $0, color: $1)) },
            onOpenCard: { run.cardPresenter.open(WelcomeCardOverlay(part: part, tile: $0)) },
            onRunAnswer: { [run, model] answer, tile, page in
                await run.answer(answer, for: tile, in: part, page: page, model: model)
            }
        )
    }
}
