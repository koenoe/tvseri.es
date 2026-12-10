import Foundation

/// Apple's App Attest (`DCAppAttestService`) as `AppIntegrity` uses it, so
/// tests can stand in for the Secure Enclave and Apple's server.
public protocol AppAttesting: Sendable {
    /// `false` on the simulator, on Macs and on devices without the Secure
    /// Enclave support: the app then sends no app token.
    var isSupported: Bool { get }
    /// A new key in the Secure Enclave; its id (base64) is all we keep.
    func generateKey() async throws(AppAttestFailure) -> String
    /// Apple's attestation of the key over `clientDataHash`. Reaches
    /// Apple's server, which may be unavailable.
    func attestKey(_ keyId: String, clientDataHash: Data) async throws(AppAttestFailure) -> Data
    /// An assertion by the attested key over `clientDataHash`, made on the
    /// device.
    func generateAssertion(_ keyId: String, clientDataHash: Data) async throws(AppAttestFailure) -> Data
}

/// What App Attest's `DCError` means for the app.
public enum AppAttestFailure: Error, Sendable, Equatable {
    /// `serverUnavailable`: try again later with the same key and the same
    /// `clientDataHash`.
    case serverUnavailable
    /// `invalidKey`: the key is gone (a reinstall, a restored backup, a key
    /// already attested): make a new one.
    case invalidKey
    /// `featureUnsupported`, or anything else: drop the key.
    case other
}
