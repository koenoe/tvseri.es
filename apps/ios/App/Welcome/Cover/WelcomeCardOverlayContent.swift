import Core
import SwiftUI

/// The series card in whichever form the pose gives it (`DuoOverlayHost`):
/// held tall the sheet (no `onClose`: the sheet dismisses itself), closed
/// the fitted bottom card (with its height cap), open wide the modal. One
/// construction for all three.
struct WelcomeCardOverlayContent: View {
    let target: WelcomeCardOverlay
    let run: WelcomeRun
    var onClose: (() -> Void)?
    var maxCardHeight: CGFloat?
    let onBackdrop: (WelcomeArt) -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        if let welcome = run.session.welcome {
            WelcomeSeriesCard(
                part: target.part,
                tile: target.tile,
                welcome: welcome,
                onBackdrop: { onBackdrop(WelcomeArt(backdrop: $0, color: $1)) },
                onAnswer: answer,
                onClose: onClose,
                maxCardHeight: maxCardHeight
            )
        }
    }

    private func answer(_ answer: WelcomeAnswer, page: SeriesPage) {
        let run = run
        let model = model
        let target = target
        Task { await run.answer(answer, for: target.tile, in: target.part, page: page, model: model) }
    }
}

/// The art the cover's ground follows: the last series opened or tapped.
struct WelcomeArt: Equatable {
    let backdrop: String
    let color: String?
}
