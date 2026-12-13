import AuthenticationServices
import Core
import Foundation

extension AppleSignInOutcome {
    /// How `SignInWithAppleButton`'s request ended, as the model reads it:
    /// Apple's identity token and code as text, and the name Apple shares on
    /// the first sign-in only. A closed sheet is no error.
    init(_ result: Result<ASAuthorization, any Error>) {
        switch result {
        case let .success(authorization):
            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let token = credential.identityToken.flatMap({ String(data: $0, encoding: .utf8) }),
                  let code = credential.authorizationCode.flatMap({ String(data: $0, encoding: .utf8) })
            else {
                self = .failed
                return
            }
            self = .authorized(AppleCredential(
                identityToken: token,
                authorizationCode: code,
                name: Self.name(credential.fullName)
            ))
        case let .failure(error):
            self = (error as? ASAuthorizationError)?.code == .canceled ? .cancelled : .failed
        }
    }

    private static func name(_ components: PersonNameComponents?) -> String? {
        guard let components else { return nil }
        let name = components.formatted(.name(style: .medium)).trimmingCharacters(in: .whitespaces)
        return name.isEmpty ? nil : name
    }
}
