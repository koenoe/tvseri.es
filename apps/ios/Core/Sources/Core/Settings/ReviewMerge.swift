import Foundation

/// The review list as the web's card holds it: its entries in the order
/// they arrived, each answered under an item with that item's words; the
/// groups are drawn from them. Pages and fixes merge as the schema says
/// (`AppConnectionReviewSchema`), replayed from `contract/rules/review-merge/`:
/// - a page's entries whose keys aren't held go after the held ones, in
///   its order, under their items; a key already held is ignored;
/// - a write's `closed` keys leave; an entry in `open` takes the place of
///   the held entry with its key, under its incoming item (one not held
///   goes last); keys in neither stay as they are;
/// - each group's items are its entries gathered by item key, in the order
///   of their first entry; Which series? then by most entries first, ties
///   in that order;
/// - an item's ask, why, query and title are its first entry's, except a
///   series-not-found item's title: its query with more than one entry,
///   else that entry's label.
public struct ReviewList: Sendable, Equatable {
    /// The words an entry was answered with
    struct ItemWords: Sendable, Equatable {
        let ask: ConnectionReview.Ask
        let key: String
        let query: String
        let title: String
        let why: String
    }

    struct Placed: Sendable, Equatable {
        let entry: ConnectionReview.Entry
        let item: ItemWords
        let group: ConnectionReview.Group.Kind
    }

    struct Head: Sendable, Equatable {
        let id: ConnectionReview.Group.Kind
        let name: String
        let skipAll: ConnectionReview.Group.SkipAll
        let what: String
    }

    private(set) var placed: [Placed]
    private var heads: [Head]
    /// Entries closed at the tap, still held until the server answers: a
    /// re-asked one comes back in its own place, a refused one where it was
    private(set) var hidden: Set<String> = []

    /// The list an answer holds: its groups and its entries' order
    public init(groups: [ConnectionReview.Group], order: [String]) {
        heads = groups.map { Head(id: $0.id, name: $0.name, skipAll: $0.skipAll, what: $0.what) }
        placed = Self.placed(groups, order: order)
    }

    /// The groups as drawn: always the answer's groups, each with its items
    public var groups: [ConnectionReview.Group] {
        heads.map { head in
            var items: [ConnectionReview.Item] = []
            var index: [String: Int] = [:]
            for place in placed where place.group == head.id && !hidden.contains(place.entry.key) {
                if let at = index[place.item.key] {
                    items[at].entries.append(place.entry)
                } else {
                    index[place.item.key] = items.count
                    let words = place.item
                    items.append(ConnectionReview.Item(ask: words.ask, entries: [place.entry], key: words.key, query: words.query, title: words.title, why: words.why))
                }
            }
            items = items.map(Self.titled)
            if head.id == .ambiguous {
                items = items.enumerated()
                    .sorted { ($0.element.entries.count, -$0.offset) > ($1.element.entries.count, -$1.offset) }
                    .map(\.element)
            }
            return ConnectionReview.Group(id: head.id, items: items, name: head.name, skipAll: head.skipAll, what: head.what)
        }
    }

    /// The entries held, those closed at the tap too
    public var keys: Set<String> { Set(placed.map(\.entry.key)) }

    /// Closed at the tap: drawn no more, held until the answer
    public mutating func hide(_ keys: [String]) {
        hidden.formUnion(keys)
    }

    /// Back where they were: a refusal, or what a write didn't close
    public mutating func unhide(_ keys: [String]) {
        hidden.subtract(keys)
    }

    /// A later page
    public mutating func add(groups incoming: [ConnectionReview.Group], order: [String]) {
        let held = keys
        placed += Self.placed(incoming, order: order).filter { !held.contains($0.entry.key) }
    }

    /// A write's answer: `closed` leave, `open` asked again
    public mutating func write(closed: Set<String>, open: [ConnectionReview.Group]) {
        placed.removeAll { closed.contains($0.entry.key) }
        hidden.subtract(closed)
        for asked in Self.placed(open, order: []) {
            hidden.remove(asked.entry.key)
            if let at = placed.firstIndex(where: { $0.entry.key == asked.entry.key }) {
                placed[at] = asked
            } else {
                placed.append(asked)
            }
        }
    }

    /// Skip all: the group's entries leave
    public mutating func clear(_ group: ConnectionReview.Group.Kind) {
        placed.removeAll { $0.group == group }
        hidden.formIntersection(keys)
    }

    /// The groups' entries in `order`; any it doesn't name after, as listed
    private static func placed(_ groups: [ConnectionReview.Group], order: [String]) -> [Placed] {
        var byKey: [String: Placed] = [:]
        var listed: [String] = []
        for group in groups {
            for item in group.items {
                let words = ItemWords(ask: item.ask, key: item.key, query: item.query, title: item.title, why: item.why)
                for entry in item.entries where byKey[entry.key] == nil {
                    byKey[entry.key] = Placed(entry: entry, item: words, group: group.id)
                    listed.append(entry.key)
                }
            }
        }
        var seen = Set<String>()
        let keys = (order + listed).filter { byKey[$0] != nil && seen.insert($0).inserted }
        return keys.compactMap { byKey[$0] }
    }

    private static func titled(_ item: ConnectionReview.Item) -> ConnectionReview.Item {
        guard item.key.hasPrefix("sn:") else { return item }
        var item = item
        if item.entries.count > 1 {
            item.title = item.query
        } else if let only = item.entries.first {
            item.title = only.label
        }
        return item
    }
}

extension ConnectionReview {
    /// A later page read into the list
    public func adding(_ page: Page) -> ConnectionReview {
        var next = self
        next.list.add(groups: page.groups, order: page.order)
        next.nextCursor = page.nextCursor
        return next
    }

    /// A write's answer: `closed` leave, `open` asked again, each in its
    /// own place; `reopening` (the tapped item's entries) come back unless
    /// closed, as a write that stopped part-way leaves them. The count
    /// drops by the closed keys still held, so nothing is counted off twice
    public func settling(closed: [String], open: [Group] = [], reopening: [Entry] = []) -> ConnectionReview {
        var next = self
        let keys = Set(closed)
        next.count = max(0, count - keys.intersection(list.keys).count)
        next.list.unhide(reopening.map(\.key))
        next.list.write(closed: keys, open: open)
        return next
    }

    /// Skip all: the group's items leave; `closed` counts those not loaded too
    public func skippingAll(_ group: Group.Kind, closed: Int) -> ConnectionReview {
        var next = self
        next.list.clear(group)
        next.count = max(0, count - closed)
        return next
    }

    /// One item's entries closed before the server answered (Skip and a
    /// fix close at once, the web's optimistic close): drawn no more,
    /// counted off, held for the answer
    public func closing(_ item: Item) -> ConnectionReview {
        var next = self
        next.list.hide(item.entries.map(\.key))
        return next
    }

    /// Refused: the item back where it was
    public func reopening(_ item: Item) -> ConnectionReview {
        var next = self
        next.list.unhide(item.entries.map(\.key))
        return next
    }
}

/// A write's answers
public struct ReviewResolved: Decodable, Sendable, Equatable {
    public let closed: [String]
    /// A part-way failure, worded; nil when it all went through
    public let failed: String?
    public let open: [ConnectionReview.Group]
    public let toast: String?
}

public struct ReviewDismissed: Decodable, Sendable, Equatable {
    public let closed: [String]
    public let failed: String?
    public let toast: String?
}

public struct ReviewDismissedAll: Decodable, Sendable, Equatable {
    public let closed: Int
    public let toast: String
}
