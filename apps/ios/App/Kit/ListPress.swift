import AuthenticationServices
import Core
import SwiftUI

extension AppModel {
    /// Every watchlist and favourites control's press (`AppModel.pressList`,
    /// in Core): signed out it asks to sign in, a refused press says why in
    /// a toast, a failed write says so once the control shows its old state.
    @discardableResult
    func press(
        _ list: SeriesMarkCommand.ListKind,
        seriesID: Int,
        region: String = Locale.appRegion,
        fallback: Bool? = nil,
        toast: ToastCenter?,
        signIn session: WebAuthenticationSession
    ) -> ListPressOutcome {
        let outcome = pressList(list, seriesID: seriesID, region: region, fallback: fallback) {
            toast?.show(MarkingCopy.errorMessage, isError: true)
        }
        switch outcome {
        case .signIn:
            Task { await signIn(with: session) }
        case let .blocked(message):
            toast?.show(message)
        case .ignored, .started:
            break
        }
        return outcome
    }
}
