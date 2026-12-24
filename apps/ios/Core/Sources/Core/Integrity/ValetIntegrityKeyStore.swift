import Foundation
import Valet

/// The Keychain behind `IntegrityKeyStore`: the session's group and
/// accessibility (readable after the first unlock, never synced or restored
/// to another device, where the key wouldn't work anyway), its own item.
public final class ValetIntegrityKeyStore: IntegrityKeyStore {
    private static let key = "appAttestKey"

    private let valet: Valet

    /// `accessGroup` is the full group, `<Team ID>.<group>`.
    public init?(accessGroup: String) {
        guard let valet = Valet.shared(accessGroup: accessGroup) else { return nil }
        self.valet = valet
    }

    public func read() throws(TokenStoreError) -> IntegrityKey? {
        let data: Data
        do {
            data = try valet.object(forKey: Self.key)
        } catch .itemNotFound {
            return nil
        } catch {
            // Locked before the first unlock, or any other Keychain failure:
            // no verdict, so the app sends no token this time and keeps the
            // item.
            throw .unavailable
        }
        return try? JSONDecoder().decode(IntegrityKey.self, from: data)
    }

    public func write(_ key: IntegrityKey) {
        guard let data = try? JSONEncoder().encode(key) else { return }
        try? valet.setObject(data, forKey: Self.key)
    }

    public func clear() {
        try? valet.removeObject(forKey: Self.key)
    }
}
