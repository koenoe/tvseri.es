import AuthenticationServices
import Core
import UIKit

/// One native Sign in with Apple request (`ASAuthorizationController`),
/// asking for the name and email, with the model's hashed nonce. Apple
/// draws its own sheet over the key window.
@MainActor
final class AppleAuthorization: NSObject {
    /// The request under way: the controller holds its delegate weakly, so
    /// this keeps it alive until Apple answers.
    private static var inFlight: AppleAuthorization?

    private var continuation: CheckedContinuation<AppleSignInOutcome, Never>?
    private var controller: ASAuthorizationController?

    /// Runs the request and says how Apple's sheet ended.
    static func run(nonce: String) async -> AppleSignInOutcome {
        let request = ASAuthorizationAppleIDProvider().createRequest()
        request.requestedScopes = [.fullName, .email]
        request.nonce = nonce
        let authorization = AppleAuthorization()
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = authorization
        controller.presentationContextProvider = authorization
        authorization.controller = controller
        inFlight = authorization
        return await withCheckedContinuation { continuation in
            authorization.continuation = continuation
            controller.performRequests()
        }
    }

    private func finish(_ outcome: AppleSignInOutcome) {
        continuation?.resume(returning: outcome)
        continuation = nil
        controller = nil
        if Self.inFlight === self { Self.inFlight = nil }
    }
}

extension AppleAuthorization: ASAuthorizationControllerDelegate {
    nonisolated func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        MainActor.assumeIsolated { finish(AppleSignInOutcome(.success(authorization))) }
    }

    nonisolated func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: any Error) {
        MainActor.assumeIsolated { finish(AppleSignInOutcome(.failure(error))) }
    }
}

extension AppleAuthorization: ASAuthorizationControllerPresentationContextProviding {
    nonisolated func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        MainActor.assumeIsolated {
            let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            if let key = scenes.flatMap(\.windows).first(where: \.isKeyWindow) {
                return key
            }
            guard let scene = scenes.first else {
                preconditionFailure("Sign in with Apple asked with no window scene")
            }
            return ASPresentationAnchor(windowScene: scene)
        }
    }
}
