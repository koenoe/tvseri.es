/// A bounded key-value cache that drops the least recently used entry once
/// it holds `capacity`: what the app keeps in memory (decoded answers, typed
/// searches) never grows with how long the app has been open.
public struct LRUCache<Key: Hashable, Value> {
    public let capacity: Int
    private var values: [Key: Value] = [:]
    /// Oldest first. Caps are small (tens), so a linear move stays cheap.
    private var order: [Key] = []

    public init(capacity: Int) {
        precondition(capacity > 0, "An LRU cache holds at least one entry")
        self.capacity = capacity
    }

    public var count: Int { values.count }

    /// The value for `key`, now the most recently used.
    public mutating func value(for key: Key) -> Value? {
        guard let value = values[key] else { return nil }
        touch(key)
        return value
    }

    public mutating func set(_ value: Value, for key: Key) {
        if values.updateValue(value, forKey: key) == nil {
            order.append(key)
            if order.count > capacity {
                values.removeValue(forKey: order.removeFirst())
            }
        } else {
            touch(key)
        }
    }

    public mutating func remove(_ key: Key) {
        guard values.removeValue(forKey: key) != nil else { return }
        order.removeAll { $0 == key }
    }

    public mutating func removeAll() {
        values.removeAll()
        order.removeAll()
    }

    private mutating func touch(_ key: Key) {
        guard let index = order.firstIndex(of: key), index != order.count - 1 else { return }
        order.remove(at: index)
        order.append(key)
    }
}

extension LRUCache: Sendable where Key: Sendable, Value: Sendable {}
