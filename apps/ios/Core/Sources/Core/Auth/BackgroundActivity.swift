/// Asks the system for time to finish work the app has started, should it go
/// to the background meanwhile (`UIApplication.beginBackgroundTask` in the
/// app). A refresh runs inside one, so iOS doesn't suspend the app between
/// the auth server rotating the pair and the Keychain holding the new one.
public protocol BackgroundActivity: Sendable {
    func run<T: Sendable>(_ name: String, _ work: () async -> T) async -> T
}

/// No background time: `swift test`, previews.
public struct ForegroundOnly: BackgroundActivity {
    public init() {}

    public func run<T: Sendable>(_ name: String, _ work: () async -> T) async -> T {
        await work()
    }
}
