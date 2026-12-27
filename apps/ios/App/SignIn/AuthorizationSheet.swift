import AuthenticationServices

/// One system sheet for Apple, saved passkeys or passkey registration.
@MainActor
final class AuthorizationSheet: NSObject, ASAuthorizationControllerDelegate {
    private var finish: ((Result<ASAuthorization?, any Error>) -> Void)?

    static func perform(
        _ requests: [ASAuthorizationRequest],
        run: (ASAuthorizationController) -> Void = { $0.performRequests() }
    ) async throws -> ASAuthorization? {
        let sheet = AuthorizationSheet()
        defer { sheet.finish = nil }
        return try await WindowAnchor.present { anchor, finish in
            sheet.finish = finish
            let controller = ASAuthorizationController(authorizationRequests: requests)
            controller.delegate = sheet
            controller.presentationContextProvider = anchor
            run(controller)
        }
    }

    nonisolated func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        MainActor.assumeIsolated { finish?(.success(authorization)) }
    }

    nonisolated func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: any Error) {
        let closed = (error as? ASAuthorizationError)?.code == .canceled
        MainActor.assumeIsolated { finish?(closed ? .success(nil) : .failure(error)) }
    }
}
