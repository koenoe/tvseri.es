import Core
import SwiftUI

extension View {
    /// The welcome's series card in the pose's form (`DuoOverlayHost`): held
    /// tall the sheet, closed the fitted bottom card, open wide the modal,
    /// each over the series' own ink.
    @MainActor func welcomeCardOverlays(run: WelcomeRun, onArt: @escaping (WelcomeArt) -> Void) -> some View {
        let close = { run.cardPresenter.close() }
        return duoOverlays(
            run.cardPresenter,
            sheet: { target in
                WelcomeCardOverlayContent(target: target, run: run, onBackdrop: onArt)
                    .environment(\.toastCenter, run.toast)
            },
            cardHeader: { _ in EmptyView() },
            cardBody: { target, maxContentHeight in
                WelcomeCardOverlayContent(target: target, run: run, onClose: close, maxCardHeight: maxContentHeight, onBackdrop: onArt)
            },
            cardFill: { target, _ in Color(ink: target.tile.backdropColor ?? "") },
            panels: { panel in
                WideModalOverlay(item: panel, onClose: close) { target in
                    WelcomeCardOverlayContent(target: target, run: run, onClose: close, onBackdrop: onArt)
                } background: { target in
                    Color(ink: target.tile.backdropColor ?? "")
                }
            }
        )
    }
}
