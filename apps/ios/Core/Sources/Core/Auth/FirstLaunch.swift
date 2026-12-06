import Foundation

/// The Keychain outlives the app: a reinstall would find the last install's
/// pair and come up signed in. UserDefaults goes with the app, so a missing
/// marker there means the first launch of this install, and any stored pair
/// is stale.
public enum FirstLaunch {
    static let key = "es.tvseri.installed"

    /// Clears a stale pair on the first launch of an install. The marker is
    /// written only after the Keychain answered: before the device's first
    /// unlock both are unreadable, and that launch must neither wipe a live
    /// session nor count as the first.
    public static func clearStaleSession(tokens: any TokenStore, defaults: UserDefaults = .standard) {
        guard !defaults.bool(forKey: key) else { return }
        do {
            try tokens.clear()
        } catch {
            return
        }
        defaults.set(true, forKey: key)
    }
}
