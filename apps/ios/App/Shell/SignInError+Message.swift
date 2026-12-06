import Core
import Foundation

extension SignInError {
    /// What the member reads when a sign-in didn't end signed in.
    var message: LocalizedStringResource {
        switch self {
        case .refused: .signInRefused
        case .unavailable: .signInUnavailable
        }
    }
}
