import Foundation

extension AppModel {
    /// The longest name a passkey can have (`PASSKEY_NAME_MAX`).
    public static let passkeyNameLimit = 50

    /// Adds a passkey: the API's creation options, the platform's passkey
    /// made in `register` (nil when its sheet was closed; it throws
    /// `PasskeyPlatformFailure` otherwise), then the API checks and keeps
    /// it, named `name` (the device's model) and answers the list, which
    /// the screen keeps.
    public func addPasskey(name: String, through register: (PasskeyCreation) async throws -> PasskeyRegistration?) async -> PasskeyAddOutcome {
        struct Payload: Encodable {
            let attestationObject: String
            let clientDataJSON: String
            let credentialId: String
            let name: String
        }
        let name = Self.passkeyName(name) ?? "iPhone"
        let creation: PasskeyCreation
        do {
            creation = try await passkeyRequest(PasskeyCreation.self) {
                try await services.client.post("/api/app/me/passkeys/options")
            }
        } catch {
            return addOutcome(error)
        }
        let registration: PasskeyRegistration?
        do {
            registration = try await register(creation)
        } catch PasskeyPlatformFailure.alreadyOnDevice {
            return .alreadyAdded
        } catch {
            return .failed
        }
        guard let registration else { return .cancelled }
        let payload = Payload(
            attestationObject: registration.attestationObject.base64URLEncodedString(),
            clientDataJSON: registration.clientDataJSON.base64URLEncodedString(),
            credentialId: registration.credentialID.base64URLEncodedString(),
            name: name
        )
        do {
            return .added(try await passkeyRequest(Passkeys.self, keeps: true) {
                try await services.client.post("/api/app/me/passkeys", json: payload)
            })
        } catch {
            return addOutcome(error)
        }
    }

    /// Renames a passkey (`PATCH /api/app/me/passkeys/{id}`), trimmed and cut
    /// to the API's limit; an empty name is never sent.
    public func renamePasskey(_ id: String, to name: String) async -> PasskeyChangeOutcome {
        struct Payload: Encodable {
            let name: String
        }
        guard let path = Self.passkeyPath(id), let name = Self.passkeyName(name) else { return .failed }
        return await changePasskeys { try await services.client.patch(path, json: Payload(name: name)) }
    }

    /// Removes a passkey (`DELETE /api/app/me/passkeys/{id}`): it no longer
    /// signs in.
    public func removePasskey(_ id: String) async -> PasskeyChangeOutcome {
        guard let path = Self.passkeyPath(id) else { return .failed }
        return await changePasskeys { try await services.client.delete(path) }
    }

    // MARK: Private

    /// A passkey's path: its id is a credential id, base64url, so it can
    /// never reach past its own segment.
    private static func passkeyPath(_ id: String) -> String? {
        guard Data(base64URLEncoded: id).map({ !$0.isEmpty }) == true else { return nil }
        return "/api/app/me/passkeys/\(id)"
    }

    private static func passkeyName(_ name: String) -> String? {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        return String(String(trimmed.prefix(passkeyNameLimit)).trimmingCharacters(in: .whitespacesAndNewlines))
    }

    private func changePasskeys(_ send: () async throws -> APIResponse) async -> PasskeyChangeOutcome {
        do {
            return .changed(try await passkeyRequest(Passkeys.self, keeps: true, send))
        } catch .api(.notFound) {
            return .gone
        } catch {
            return error.endedSession ? .signedOut : .failed
        }
    }

    private func addOutcome(_ error: LoadError) -> PasskeyAddOutcome {
        switch error {
        case .api(.refused(.passkeyNotVerified)): .notVerified
        case .api(.refused(.passkeyAlreadyAdded)): .alreadyAdded
        case .api(.refused(.passkeyLimit)): .limit
        case .api(.refused(.reauthRequired)): .reauthRequired
        default: error.endedSession ? .signedOut : .failed
        }
    }

    /// One passkey call: its answer decoded off the main thread once the
    /// session still stands; a list (`keeps`) is kept as the screen's. A 426
    /// or an ended session reaches the model's one handler.
    private func passkeyRequest<Value: Decodable & Sendable>(
        _ type: Value.Type,
        keeps: Bool = false,
        _ work: () async throws -> APIResponse
    ) async throws(LoadError) -> Value {
        var answered: APIResponse?
        let value = try await sendProfileRequest(type) {
            let response = try await work()
            answered = response
            return response
        }
        if keeps, let answered { services.screens.save(answered, for: .passkeys) }
        return value
    }
}
