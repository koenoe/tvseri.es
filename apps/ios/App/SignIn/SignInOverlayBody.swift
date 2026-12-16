import Core
import SwiftUI

/// The overlay's content in every form: every way in, or the other ways.
struct SignInOverlayBody: View {
    let overlay: SignInOverlay
    let onClose: () -> Void

    @Environment(AppModel.self) private var model

    var body: some View {
        switch overlay {
        case .signIn:
            SignInWays(onDone: onClose)
        case .otherWays:
            OtherWaysList(ways: model.config.signIn.otherWays, onDone: onClose)
        }
    }

    /// The card's and sheet's title, the config's own words.
    static func title(of overlay: SignInOverlay, in config: SignInConfig) -> String {
        switch overlay {
        case .signIn: config.title
        case .otherWays: config.others
        }
    }
}
