import AuthenticationServices
import Core
import Foundation

extension AppleSignInOutcome {
    /// How `SignInWithAppleButton`'s request ended, as the model reads it
    /// (`AppleCredential(_:)`). A closed sheet is no error.
    init(_ result: Result<ASAuthorization, any Error>) {
        switch result {
        case let .success(authorization):
            guard let appleID = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let credential = AppleCredential(appleID)
            else {
                self = .failed
                return
            }
            self = .authorized(credential)
        case let .failure(error):
            self = (error as? ASAuthorizationError)?.code == .canceled ? .cancelled : .failed
        }
    }
}
