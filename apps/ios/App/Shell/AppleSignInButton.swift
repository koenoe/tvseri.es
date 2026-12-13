import AuthenticationServices
import Core
import SwiftUI

/// Apple's own Sign in with Apple button, "Continue with Apple", signing in
/// natively: white on a dark ground and black on a light one (HIG), and the
/// kit capsules' shape and height beside it, so it is never the smaller one.
struct AppleSignInButton: View {
    var size: CapsuleSize = .md

    @Environment(AppModel.self) private var model
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let height = size.scaledHeight(at: typeSize)
        SignInWithAppleButton(.continue) { request in
            request.requestedScopes = [.fullName, .email]
            request.nonce = model.startAppleSignIn()
        } onCompletion: { result in
            let outcome = AppleSignInOutcome(result)
            Task { await model.finishAppleSignIn(outcome) }
        }
        .signInWithAppleButtonStyle(colorScheme == .dark ? .white : .black)
        .frame(maxWidth: .infinity)
        .frame(height: height)
        .clipShape(.capsule)
        .disabled(model.isSigningIn)
    }
}
