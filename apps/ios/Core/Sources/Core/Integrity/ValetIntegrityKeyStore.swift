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
        let parts = accessGroup.split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)
        guard parts.count == 2,
              let group = SharedGroupIdentifier(appIDPrefix: parts[0], nonEmptyGroup: parts[1])
        else { return nil }
        valet = .sharedGroupValet(withExplicitlySet: group, accessibility: .afterFirstUnlockThisDeviceOnly)
    }

    /// A Keychain that can't answer (before the first unlock) reads as no
    /// key: the app sends no token this time and keeps the item.
    public func read() -> IntegrityKey? {
        guard let data = try? valet.object(forKey: Self.key) else { return nil }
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
