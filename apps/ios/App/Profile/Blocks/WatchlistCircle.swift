import Core
import SwiftUI

/// A series' 32 pt watchlist circle (the web's `WatchlistAdd`): the viewer's
/// own watchlist, through the shared press (`AppModel.press`).
struct WatchlistCircle: View {
    let seriesID: Int
    let title: String
    /// What the page's answer says, until the series' own state is known.
    var fallback: Bool?
    /// Off on a shelf, whose posters' circles stay lit through a write; a
    /// second press is ignored either way.
    var dimsWhileBusy = true

    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.signInActions) private var signInActions

    var body: some View {
        let state = model.listState(.watchlist, seriesID: seriesID, fallback: fallback)
        let isOn = state.isOn ?? fallback ?? false
        CircleActionButton(
            glyph: .bookmark20,
            activeGlyph: .bookmarkFilled24,
            isActive: isOn,
            isDisabled: dimsWhileBusy && state.isBusy,
            accessibilityLabel: isOn ? "Remove \(title) from watchlist" : "Add \(title) to watchlist"
        ) {
            model.press(.watchlist, seriesID: seriesID, fallback: fallback, toast: toast, signIn: signInActions)
        }
    }
}
