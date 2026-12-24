import Valet

extension Valet {
    /// The app's one kind of Keychain access: the explicit group
    /// `<Team ID>.<group>`, as the entitlements and Info.plist spell it,
    /// readable after the first unlock, never synced or restored to another
    /// device. Another group or accessibility finds nothing the app saved.
    static func shared(accessGroup: String) -> Valet? {
        let parts = accessGroup.split(separator: ".", maxSplits: 1, omittingEmptySubsequences: false).map(String.init)
        guard parts.count == 2,
              let group = SharedGroupIdentifier(appIDPrefix: parts[0], nonEmptyGroup: parts[1])
        else { return nil }
        return .sharedGroupValet(withExplicitlySet: group, accessibility: .afterFirstUnlockThisDeviceOnly)
    }
}
