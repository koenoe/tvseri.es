import CryptoKit
import Foundation
import WebKit

/// Where a service's sign-in keeps its cookies on this device: one store
/// per tvseri.es member and service, so no session reaches another member's
/// account or shares a jar with another service or any other page the app
/// shows. Made only when Connect opens the sign-in, and forgotten with a
/// cancel before the link, a Disconnect (here or on the web), and the end of
/// the member's session (sign-out, account deletion, `AccountGone`).
@MainActor
enum ConnectionWebStore {
    /// The member's store for `service`, remembered until it's forgotten.
    static func store(member: String, service: String, defaults: UserDefaults = .standard) -> WKWebsiteDataStore {
        let id = identifier(member: member, service: service)
        var kept = kept(defaults)
        if !kept.contains(id) {
            kept.append(id)
            defaults.set(kept.map(\.uuidString), forKey: keptKey)
        }
        return WKWebsiteDataStore(forIdentifier: id)
    }

    /// Forgets the member's store for `service`: its cookies and storage,
    /// then the store itself.
    static func forget(member: String, service: String, defaults: UserDefaults = .standard) async {
        await forget(identifier(member: member, service: service), defaults: defaults)
    }

    /// Forgets every store this device kept, whoever's: the end of a
    /// session. None kept, nothing is asked of WebKit.
    static func forgetAll(defaults: UserDefaults = .standard) async {
        for id in kept(defaults) {
            await forget(id, defaults: defaults)
        }
    }

    /// Whether the device keeps a store for the member's `service`.
    static func keeps(member: String, service: String, defaults: UserDefaults = .standard) -> Bool {
        kept(defaults).contains(identifier(member: member, service: service))
    }

    /// The store's name: WebKit names a store by a UUID, so the member and
    /// the service are hashed into one, the same on every launch.
    nonisolated static func identifier(member: String, service: String) -> UUID {
        let d = Array(SHA256.hash(data: Data("connection.\(member).\(service)".utf8)))
        return UUID(uuid: (
            d[0], d[1], d[2], d[3], d[4], d[5], (d[6] & 0x0F) | 0x80, d[7],
            (d[8] & 0x3F) | 0x80, d[9], d[10], d[11], d[12], d[13], d[14], d[15]
        ))
    }

    // MARK: Private

    /// The stores made on this device. Our own list, not WebKit's: asked for
    /// its stores in an app that made none, WebKit crashed its own queue.
    private static let keptKey = "connectionWebStores"

    private static func kept(_ defaults: UserDefaults) -> [UUID] {
        (defaults.stringArray(forKey: keptKey) ?? []).compactMap(UUID.init(uuidString:))
    }

    private static func forget(_ id: UUID, defaults: UserDefaults) async {
        await clear(id)
        // Gone from disk once no page holds it; one still open is cleared above
        try? await WKWebsiteDataStore.remove(forIdentifier: id)
        defaults.set(kept(defaults).filter { $0 != id }.map(\.uuidString), forKey: keptKey)
    }

    /// Every record of the store, whether or not a page still shows it.
    private static func clear(_ id: UUID) async {
        let store = WKWebsiteDataStore(forIdentifier: id)
        await store.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast)
    }
}
