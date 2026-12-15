import Core
import SwiftUI

/// The step on screen: the opening, then the server's steps one at a time.
struct WelcomeStepContent: View {
    let welcome: Welcome
    let run: WelcomeRun
    let posterZoom: Namespace.ID
    let onStart: () -> Void
    let onAdvance: () -> Void
    let onFocusArt: (WelcomeArt) -> Void

    @Environment(AppModel.self) private var model

    private var session: WelcomeSession { run.session }

    var body: some View {
        if session.flow.isOpening {
            WelcomeIntroView(welcome: welcome, top: session.top, onStart: onStart)
        } else {
            switch session.flow.part {
            case .services:
                WelcomeServicesStep(welcome: welcome, session: session, settingsData: run.settings, editor: run.servicesEditor)
            case .watching:
                grid(.watching)
            case .watched:
                grid(.watched)
            case .username:
                WelcomeUsernameStep(welcome: welcome, session: session, action: run.usernameAction, onSaved: onAdvance)
            case .history:
                WelcomeHistoryStep(welcome: welcome, session: session)
            case .unknown, nil:
                Color.clear
            }
        }
    }

    private func grid(_ part: SetupPart) -> WelcomeGridStep {
        WelcomeGridStep(
            part: part,
            welcome: welcome,
            session: session,
            search: run.search,
            posterZoom: posterZoom,
            onFocusArt: { onFocusArt(WelcomeArt(backdrop: $0, color: $1)) },
            onOpenCard: { run.cardPresenter.open(WelcomeCardOverlay(part: part, tile: $0)) },
            onRunAnswer: { [run, model] answer, tile, page in
                await run.answer(answer, for: tile, in: part, page: page, model: model)
            }
        )
    }
}
