import Foundation

/// Whether iOS lets the app send messages on this phone. iOS asks once, per
/// phone; after a no only its own Settings can turn them on.
public enum PushPermission: Sendable, Equatable {
    case unasked, on, denied
}

/// Which of Apple's two push services gave this build its address: one
/// signed for development registers with the sandbox's.
public enum PushService: String, Encodable, Sendable {
    case production, sandbox
}

/// iOS's notifications and Apple's push service as `AppModel` uses them, so
/// tests can stand in for both.
public protocol PushSystem: Sendable {
    var service: PushService { get }
    func permission() async -> PushPermission
    /// iOS's one question, and its answer
    func ask() async -> PushPermission
    /// Asks Apple for this phone's address, which comes back to
    /// `AppModel.registerPhone(_:)`
    func register() async
    /// Apple refuses every message to this phone from now on, and what it
    /// showed goes: it was for the member who left
    func unregister() async
    /// The red 1 on the app's icon goes
    func clearBadge() async
}
