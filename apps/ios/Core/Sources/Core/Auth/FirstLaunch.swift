import Foundation

/// The Keychain outlives the app: a reinstall would find the last install's
/// pair and come up signed in. UserDefaults goes with the app, so a missing
/// marker there means the first launch of this install, and any stored pair
/// is stale.
public enum FirstLaunch {
    static let key = "es.tvseri.installed"

    /// Clears a stale pair on the first launch of an install, and the last
    /// install's App Attest key id (its key doesn't survive a reinstall).
    /// The marker is written only after the Keychain answered: before the
    /// device's first unlock both are unreadable, and that launch must
    /// neither wipe a live session nor count as the first.
    public static func clearStaleSession(
        tokens: any TokenStore,
        integrityKeys: (any IntegrityKeyStore)? = nil,
        defaults: UserDefaults = .standard
    ) {
        guard !defaults.bool(forKey: key) else { return }
        do {
            try tokens.clear()
        } catch {
            return
        }
        integrityKeys?.clear()
        defaults.set(true, forKey: key)
    }
}
