import SwiftUI

/// The page under an in-page overlay (the closed card) doesn't scroll. Read
/// here, not in the shell's body: read there, each open re-ran the shell,
/// whose tabs then laid their pages out again (11 Dec, open wide on the Duo:
/// 100 ms lost as Settings came in).
///
/// Search writes nothing here: its dim takes every touch off the card
/// (`SearchOpenTests`), and a value written into the page's environment at
/// each open made every view under it check its environment again: 55 ms
/// of an 80 ms card open (optimised build, 12 Dec). The Spotlight reads
/// Search's state itself (`SpotlightPageControl`).
struct ShellScrollLock: ViewModifier {
    let overlays: OverlayPresenter<SignInOverlay>

    func body(content: Content) -> some View {
        content.scrollDisabled(overlays.inPageTarget != nil)
    }
}
