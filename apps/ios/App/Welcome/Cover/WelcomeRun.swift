import Core
import Foundation
import Observation

/// One opening of the welcome: what the cover owns for its whole run, made
/// once where it is presented (`ShellView.openWelcome`), never in the
/// cover's init, which runs again whenever the shell's body does. Its
/// session and services are painted from memory at once, so a step opened
/// from Finish setting up shows on its first frame.
@MainActor
final class WelcomeRun: Identifiable {
    let startPart: SetupPart?
    /// The welcome's steps as the server last said (the config's, stored, or
    /// its bundled default), for the skeleton's dots before the welcome's
    /// own answer lands.
    let steps: [SetupPart]
    let session: WelcomeSession
    let settings = SettingsData()
    let servicesEditor = ServicesEditor()
    let toast = ToastCenter()
    let usernameAction = WelcomeUsernameAction()
    let search = WelcomeGridSearch()
    let cardPresenter = OverlayPresenter<WelcomeCardOverlay>()
    /// The last step change's way, set before it: the arriving step's
    /// transition is built from it.
    var stepSign: CGFloat = 1

    init(at part: SetupPart?, model: AppModel) {
        startPart = part
        steps = model.config.welcome.steps
        session = WelcomeSession(at: part)
        session.paint(model: model)
        settings.paint(model)
    }
}

/// Where the cover's answer stands: every piece of the cover (the step, its
/// bars, the ground, the wordmark) reads this one state, so the failed
/// screen, Try again's skeleton and the landed step stand in one frame.
enum WelcomeCoverPhase {
    case loading, failed, loaded
}

extension WelcomeRun {
    var phase: WelcomeCoverPhase {
        if session.welcome != nil { return .loaded }
        return session.failed ? .failed : .loading
    }

    /// The opening is on screen, or stood in for. Before an answer the flow
    /// has no steps, so it reads as the opening even when the cover opened
    /// at a step: until then the start says.
    var onOpening: Bool {
        phase == .loaded ? session.flow.isOpening : startPart == nil
    }

    var showsLater: Bool {
        if onOpening { return true }
        if phase == .loading, let skeletonStep { return skeletonStep.index != skeletonStep.total - 1 }
        return !session.flow.isLast
    }

    /// The skeleton's dots: the start step's place among the server's steps.
    var skeletonStep: (index: Int, total: Int)? {
        WelcomeLoadingSkeleton.stepIndex(for: startPart, in: steps)
    }

    func load(_ model: AppModel) async {
        async let words: Void = session.load(model: model)
        async let services: Void = settings.loadServices(model)
        _ = await (words, services)
    }

    /// Saves a grid's or a card's answer and toasts the server's words, with
    /// Undo when the answer can be taken back.
    func answer(_ answer: WelcomeAnswer, for tile: WelcomeTile, in part: SetupPart, page: SeriesPage, model: AppModel) async {
        guard let result = await session.answer(answer, page: page, in: part, model: model) else { return }
        switch result.outcome {
        case .saved, .savedUnread:
            guard let message = result.toast else { return }
            if result.undo.isEmpty {
                toast.show(message)
            } else {
                toast.show(message, undoLabel: String(localized: .undo), undo: { [self] in
                    await undo(result, page: page, in: part, model: model)
                })
            }
        case .signedOut:
            toast.showSignIn()
        case .failed:
            toast.show(String(localized: .saveFailed), isError: true)
        case .refused:
            break
        }
    }

    private func undo(_ result: SeriesStore.PressResult, page: SeriesPage, in part: SetupPart, model: AppModel) async {
        guard let undone = await session.undo(result, page: page, in: part, model: model) else { return }
        switch undone.outcome {
        case .signedOut:
            toast.showSignIn()
        case .failed:
            toast.show(undone.failureMessage ?? String(localized: .saveFailed), isError: true)
        case .saved, .savedUnread, .refused:
            break
        }
    }
}
