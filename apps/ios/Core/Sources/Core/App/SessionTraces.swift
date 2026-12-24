import Foundation
import Pulse

/// What a session leaves on the device besides its pair and snapshots, for
/// `endSession()` to clear.
public struct SessionTraces: Sendable {
    /// Our transport keeps no URL cache; this is whatever else used one.
    public var urlCache: URLCache
    public var notifications: any NotificationClearing
    /// The internal console's store, in builds that start it.
    public var consoleLog: LoggerStore?

    public init(urlCache: URLCache, notifications: any NotificationClearing, consoleLog: LoggerStore?) {
        self.urlCache = urlCache
        self.notifications = notifications
        self.consoleLog = consoleLog
    }
}
