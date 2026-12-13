import AuthenticationServices
import UIKit

/// One run of the system's authorization sheet (`ASAuthorizationController`)
/// as an async call: Sign in with Apple, a saved passkey, or a new passkey,
/// alone or together in one sheet. Answers what the member picked, `nil`
/// when they closed it, or throws the platform's error.
@MainActor
final class AuthorizationSheet: NSObject {
    /// The sheet up: the controller holds its delegate weakly, so this keeps
    /// it alive until the platform answers.
    private static var inFlight: AuthorizationSheet?

    private var continuation: CheckedContinuation<ASAuthorization?, any Error>?
    private var controller: ASAuthorizationController?

    static func perform(_ requests: [ASAuthorizationRequest]) async throws -> ASAuthorization? {
        let sheet = AuthorizationSheet()
        let controller = ASAuthorizationController(authorizationRequests: requests)
        controller.delegate = sheet
        controller.presentationContextProvider = sheet
        sheet.controller = controller
        inFlight = sheet
        return try await withCheckedThrowingContinuation { continuation in
            sheet.continuation = continuation
            controller.performRequests()
        }
    }

    private func finish(_ result: Result<ASAuthorization?, any Error>) {
        continuation?.resume(with: result)
        continuation = nil
        controller = nil
        if Self.inFlight === self { Self.inFlight = nil }
    }
}

extension AuthorizationSheet: ASAuthorizationControllerDelegate {
    nonisolated func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        MainActor.assumeIsolated { finish(.success(authorization)) }
    }

    nonisolated func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: any Error) {
        let closed = (error as? ASAuthorizationError)?.code == .canceled
        MainActor.assumeIsolated { finish(closed ? .success(nil) : .failure(error)) }
    }
}

extension AuthorizationSheet: ASAuthorizationControllerPresentationContextProviding {
    nonisolated func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        MainActor.assumeIsolated {
            let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            if let key = scenes.flatMap(\.windows).first(where: \.isKeyWindow) {
                return key
            }
            guard let scene = scenes.first else {
                preconditionFailure("The authorization sheet asked with no window scene")
            }
            return ASPresentationAnchor(windowScene: scene)
        }
    }
}
