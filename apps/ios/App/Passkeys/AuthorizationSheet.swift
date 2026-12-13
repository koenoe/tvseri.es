import AuthenticationServices
import UIKit

/// One run of the system's authorization sheet (`ASAuthorizationController`)
/// as an async call: what the member picked, `nil` when they closed it, or
/// the platform's error. It keeps itself alive until the sheet answers (the
/// controller holds its delegate weakly) and resumes exactly once.
final class AuthorizationSheet: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    private var continuation: CheckedContinuation<ASAuthorization?, any Error>?
    private var controller: ASAuthorizationController?
    private var keepAlive: AuthorizationSheet?

    static func perform(_ requests: [ASAuthorizationRequest]) async throws -> ASAuthorization? {
        try await AuthorizationSheet().run(requests)
    }

    private func run(_ requests: [ASAuthorizationRequest]) async throws -> ASAuthorization? {
        try await withCheckedThrowingContinuation { continuation in
            self.continuation = continuation
            keepAlive = self
            let controller = ASAuthorizationController(authorizationRequests: requests)
            controller.delegate = self
            controller.presentationContextProvider = self
            self.controller = controller
            controller.performRequests()
        }
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        finish(.success(authorization))
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: any Error) {
        if (error as? ASAuthorizationError)?.code == .canceled {
            finish(.success(nil))
        } else {
            finish(.failure(error))
        }
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        if let window = KeyboardFrame.keyWindow {
            return window
        }
        // No key window (one mid-dismissal): any window of the app's scene
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        guard let scene = scenes.first else {
            preconditionFailure("The authorization sheet needs a window scene")
        }
        return scene.windows.first ?? UIWindow(windowScene: scene)
    }

    private func finish(_ result: Result<ASAuthorization?, any Error>) {
        continuation?.resume(with: result)
        continuation = nil
        controller = nil
        keepAlive = nil
    }
}
