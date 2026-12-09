/// The Library's multi-select, as the web's (`library/_lib/selection.ts`): a
/// tap toggles a series, and the selection stops at `max`, what one bulk
/// command takes (`BULK_LIBRARY_MAX`; the app's bulk route refuses more).
public struct LibrarySelection: Sendable, Equatable {
    /// What a tap did: `capped` when the selection is full (nothing changes).
    public enum Toggle: Sendable, Equatable {
        case added, removed, capped
    }

    /// The most series one bulk command takes, on the web and in the app's route.
    public static let max = 50

    public private(set) var ids: Set<Int> = []

    public init() {}

    public var isEmpty: Bool { ids.isEmpty }
    public var count: Int { ids.count }

    public func contains(_ id: Int) -> Bool {
        ids.contains(id)
    }

    @discardableResult
    public mutating func toggle(_ id: Int) -> Toggle {
        if ids.remove(id) != nil {
            return .removed
        }
        guard ids.count < Self.max else { return .capped }
        ids.insert(id)
        return .added
    }

    public mutating func clear() {
        ids.removeAll()
    }

    /// "Up to 50 at a time": the web's toast for a capped tap.
    public static let cappedMessage = "Up to \(max) at a time"
}
