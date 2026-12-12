import Foundation
import Valet

/// The Keychain behind `TokenStore`: one item holding the pair, so a rotated
/// pair is written in one step. Readable after the first unlock, never synced
/// or restored to another device, in an explicit access group from day one so
/// a later widget is an entitlement change, not a data move.
public final class ValetTokenStore: TokenStore {
    private static let key = "session"
    private static let revocationsKey = "revocations"

    private let valet: Valet

    /// `accessGroup` is the full group, `<Team ID>.<group>`, as the
    /// entitlements and Info.plist spell it.
    public init?(accessGroup: String) {
        let parts = accessGroup.split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)
        guard parts.count == 2,
              let group = SharedGroupIdentifier(appIDPrefix: parts[0], nonEmptyGroup: parts[1])
        else { return nil }
        valet = .sharedGroupValet(withExplicitlySet: group, accessibility: .afterFirstUnlockThisDeviceOnly)
    }

    public func read() throws(TokenStoreError) -> Tokens? {
        let data: Data
        do {
            data = try valet.object(forKey: Self.key)
        } catch .itemNotFound {
            return nil
        } catch {
            // Locked before first unlock, or any other Keychain failure: no
            // verdict, so the session stays.
            throw .unavailable
        }
        // An item we can't read back is no session.
        return try? JSONDecoder().decode(Tokens.self, from: data)
    }

    public func write(_ tokens: Tokens) throws(TokenStoreError) {
        do {
            try valet.setObject(JSONEncoder().encode(tokens), forKey: Self.key)
        } catch {
            throw .unavailable
        }
    }

    public func clear() throws(TokenStoreError) {
        do {
            try valet.removeObject(forKey: Self.key)
        } catch .itemNotFound {
            return
        } catch {
            throw .unavailable
        }
    }

    public func revocations() throws(TokenStoreError) -> [String] {
        let data: Data
        do {
            data = try valet.object(forKey: Self.revocationsKey)
        } catch .itemNotFound {
            return []
        } catch {
            throw .unavailable
        }
        return (try? JSONDecoder().decode([String].self, from: data)) ?? []
    }

    public func writeRevocations(_ tokens: [String]) throws(TokenStoreError) {
        guard !tokens.isEmpty else {
            do {
                try valet.removeObject(forKey: Self.revocationsKey)
            } catch .itemNotFound {
                return
            } catch {
                throw .unavailable
            }
            return
        }
        do {
            try valet.setObject(JSONEncoder().encode(tokens), forKey: Self.revocationsKey)
        } catch {
            throw .unavailable
        }
    }
}
