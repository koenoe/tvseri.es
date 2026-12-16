import Foundation

/// The member's How far back: from a day's start, or the whole history.
public enum SyncScopeChoice: Sendable, Equatable {
    case since(Date)
    case everything

    /// Sync now's `since`: the day in epoch ms; nil for Everything
    public var since: Double? {
        switch self {
        case let .since(day): (day.timeIntervalSince1970 * 1000).rounded()
        case .everything: nil
        }
    }
}
