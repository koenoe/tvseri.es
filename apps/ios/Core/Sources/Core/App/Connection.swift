import Foundation
import Network

/// The phone's connection as the system sees it, for a page that waits for
/// it to come back. A request's own error says it failed; only this says
/// when trying again makes sense.
public enum Connection {
    /// One for the app's life: a monitor has a path only once it has run.
    private static let monitor: NWPathMonitor = {
        let monitor = NWPathMonitor()
        monitor.start(queue: DispatchQueue(label: "es.tvseri.connection"))
        return monitor
    }()

    /// Starts watching: the first path takes a moment, and a request that
    /// times out has to find one.
    static func watch() { _ = monitor }

    /// Whether the system has a path the app may use now.
    public static var isUsable: Bool { monitor.currentPath.isUsable }

    /// Each change of the path, the one now first: whether the app may use it.
    public static func changes() -> some AsyncSequence<Bool, Never> & Sendable {
        NWPathMonitor().map(\.isUsable)
    }
}

private extension NWPath {
    /// On satellite there may be a path, but not for this app.
    var isUsable: Bool {
        guard status == .satisfied else { return false }
        if #available(iOS 26.1, macOS 26.1, *) { return !isUltraConstrained }
        return true
    }
}
