import SwiftUI

/// The page under Search or an in-page overlay doesn't scroll, and knows
/// Search is over it (`searchOverlayOpen`). Both are read here, not in the
/// shell's body: read there, each open re-ran the shell, whose tabs then laid
/// their pages out again as Search or Settings came in (11 Dec, open wide on
/// the Duo: 100 ms lost as Settings came in; 12 Dec, a stall at every Search
/// open, `SearchOpenTests`).
struct ShellScrollLock: ViewModifier {
    let overlays: OverlayPresenter<ShellSheet>
    let search: SearchState

    func body(content: Content) -> some View {
        content
            .scrollDisabled(search.isOpen || overlays.inPageTarget != nil)
            .environment(\.searchOverlayOpen, search.isOpen)
    }
}
