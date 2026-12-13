import AuthenticationServices
import Core
import Foundation

/// The platform's passkey ceremonies for tvseri.es: making one in Settings,
/// signing in with one, and the Apple pill's sheet with Apple and saved
/// passkeys together (Apple's documented pattern: one controller, one
/// sheet). The relying party is the server's (`rpId`, the registrable
/// domain the app's `webcredentials:$(TVS_PASSKEY_DOMAIN)` names).
enum PasskeySheets {
    /// Makes a passkey for the account; `nil` when the member closed the
    /// sheet. Throws `PasskeyPlatformFailure`.
    static func register(_ creation: PasskeyCreation) async throws -> PasskeyRegistration? {
        let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: creation.relyingParty)
        let request = provider.createCredentialRegistrationRequest(
            challenge: creation.challenge,
            name: creation.userName,
            userID: creation.userID
        )
        // Matches the server's `userVerification: 'preferred'`: prompts for
        // Face ID / vault unlock when available without breaking third-party
        // providers (like unlocked 1Password) that return UV=0.
        request.userVerificationPreference = .preferred
        // The device says it already holds one of the account's passkeys,
        // rather than making a second.
        request.excludedCredentials = creation.excludedIDs.map(ASAuthorizationPlatformPublicKeyCredentialDescriptor.init(credentialID:))
        let authorization: ASAuthorization?
        do {
            authorization = try await AuthorizationSheet.perform([request])
        } catch let error as ASAuthorizationError where error.code == .matchedExcludedCredential {
            throw PasskeyPlatformFailure.alreadyOnDevice
        } catch {
            throw PasskeyPlatformFailure.failed
        }
        guard let authorization else { return nil }
        guard let made = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialRegistration,
              let attestation = made.rawAttestationObject
        else { throw PasskeyPlatformFailure.failed }
        return PasskeyRegistration(credentialID: made.credentialID, clientDataJSON: made.rawClientDataJSON, attestationObject: attestation)
    }

    /// Signs `challenge` with a passkey the member picks; `nil` when they
    /// closed the sheet.
    static func assert(_ challenge: PasskeyChallenge) async throws -> PasskeyAssertion? {
        guard let authorization = try await AuthorizationSheet.perform([assertionRequest(challenge)]) else { return nil }
        guard let assertion = PasskeyAssertion(authorization.credential) else { throw PasskeyPlatformFailure.failed }
        return assertion
    }

    /// The Apple pill: Sign in with Apple and, with a challenge, the
    /// passkeys saved for tvseri.es, in one system sheet.
    static func signIn(_ request: NativeSignInRequest) async throws -> NativeSignInAnswer? {
        let apple = ASAuthorizationAppleIDProvider().createRequest()
        apple.requestedScopes = [.fullName, .email]
        apple.nonce = request.appleNonce
        var requests: [ASAuthorizationRequest] = [apple]
        if let challenge = request.passkey {
            requests.append(assertionRequest(challenge))
        }
        guard let authorization = try await AuthorizationSheet.perform(requests) else { return nil }
        if let assertion = PasskeyAssertion(authorization.credential) {
            return .passkey(assertion)
        }
        guard let appleID = authorization.credential as? ASAuthorizationAppleIDCredential,
              let credential = AppleCredential(appleID)
        else { throw PasskeyPlatformFailure.failed }
        return .apple(credential)
    }

    private static func assertionRequest(_ challenge: PasskeyChallenge) -> ASAuthorizationPlatformPublicKeyCredentialAssertionRequest {
        let request = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: challenge.relyingParty)
            .createCredentialAssertionRequest(challenge: challenge.challenge)
        request.userVerificationPreference = .preferred
        return request
    }
}

extension PasskeyAssertion {
    /// A platform passkey's assertion as bytes; nil for any other credential.
    init?(_ credential: any ASAuthorizationCredential) {
        guard let signed = credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion else { return nil }
        self.init(
            credentialID: signed.credentialID,
            clientDataJSON: signed.rawClientDataJSON,
            authenticatorData: signed.rawAuthenticatorData,
            signature: signed.signature,
            userID: signed.userID
        )
    }
}

extension AppleCredential {
    /// Apple's identity token and code as text, and the name Apple shares on
    /// the first sign-in only; nil without a token or code.
    init?(_ credential: ASAuthorizationAppleIDCredential) {
        guard let token = credential.identityToken.flatMap({ String(data: $0, encoding: .utf8) }),
              let code = credential.authorizationCode.flatMap({ String(data: $0, encoding: .utf8) })
        else { return nil }
        let name = credential.fullName.map { $0.formatted(.name(style: .medium)).trimmingCharacters(in: .whitespaces) }
        self.init(identityToken: token, authorizationCode: code, name: name?.isEmpty == false ? name : nil)
    }
}
