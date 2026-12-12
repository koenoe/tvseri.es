import DeviceCheck
import Foundation

/// The device's own App Attest service.
public struct DeviceAppAttest: AppAttesting {
    public init() {}

    public var isSupported: Bool {
        DCAppAttestService.shared.isSupported
    }

    public func generateKey() async throws(AppAttestFailure) -> String {
        do {
            return try await DCAppAttestService.shared.generateKey()
        } catch {
            throw Self.failure(error)
        }
    }

    public func attestKey(_ keyId: String, clientDataHash: Data) async throws(AppAttestFailure) -> Data {
        do {
            return try await DCAppAttestService.shared.attestKey(keyId, clientDataHash: clientDataHash)
        } catch {
            throw Self.failure(error)
        }
    }

    public func generateAssertion(_ keyId: String, clientDataHash: Data) async throws(AppAttestFailure) -> Data {
        do {
            return try await DCAppAttestService.shared.generateAssertion(keyId, clientDataHash: clientDataHash)
        } catch {
            throw Self.failure(error)
        }
    }

    private static func failure(_ error: any Error) -> AppAttestFailure {
        switch (error as? DCError)?.code {
        case .serverUnavailable: .serverUnavailable
        case .invalidKey: .invalidKey
        default: .other
        }
    }
}
