import SwiftUI

/// The page under Search or an in-page overlay doesn't scroll. The overlay
/// is read here, not in the shell's body: read there, opening Settings re-ran
/// the shell, whose tabs then laid their pages out again under the opening
/// modal (11 Dec, open wide on the Duo: 100 ms lost as Settings came in).
struct ShellScrollLock: ViewModifier {
    let overlays: OverlayPresenter<ShellSheet>
    let searchOpen: Bool

    func body(content: Content) -> some View {
        content.scrollDisabled(searchOpen || overlays.inPageTarget != nil)
    }
}
