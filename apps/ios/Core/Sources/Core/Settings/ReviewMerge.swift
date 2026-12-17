import Foundation

/// How a later page or a fix's `open` folds into the list held, as the web's
/// card regroups (the rules in `AppConnectionReviewSchema`'s comment; M4
/// brings `contract/rules/review-merge/` to replay):
/// - an entry leaves its item when its key is `closed`, or in any incoming
///   item (it was asked again); keys in neither stay where they are;
/// - an incoming item whose key is held keeps the held one's place, takes
///   the incoming ask, why and query, and its entries after those still
///   held; a new key goes last in its group;
/// - an item left with no entries leaves;
/// - Which series? stays ordered by most entries first, ties in order;
/// - a series-not-found item (`sn:`) with more than one entry is titled by
///   its query; with one, by its row as written.
public enum ReviewMerge {
    public static func merge(
        _ held: [ConnectionReview.Group],
        incoming: [ConnectionReview.Group],
        closed: Set<String> = []
    ) -> [ConnectionReview.Group] {
        let asked = Set(incoming.flatMap { $0.items.flatMap { $0.entries.map(\.key) } })
        let leaving = closed.union(asked)
        var groups = held.map { group in
            var group = group
            group.items = group.items.map { item in
                var item = item
                item.entries.removeAll { leaving.contains($0.key) }
                return item
            }
            return group
        }
        for next in incoming {
            guard let index = groups.firstIndex(where: { $0.id == next.id }) else {
                groups.append(next)
                continue
            }
            for item in next.items {
                if let at = groups[index].items.firstIndex(where: { $0.key == item.key }) {
                    var kept = groups[index].items[at]
                    kept.ask = item.ask
                    kept.why = item.why
                    kept.query = item.query
                    kept.title = item.title
                    kept.entries += item.entries
                    groups[index].items[at] = kept
                } else {
                    groups[index].items.append(item)
                }
            }
        }
        return groups.map { group in
            var group = group
            group.items = group.items
                .filter { !$0.entries.isEmpty }
                .map(titled)
            if group.id == .ambiguous {
                // Stable: ties keep their order
                group.items = group.items.enumerated()
                    .sorted { ($0.element.entries.count, -$0.offset) > ($1.element.entries.count, -$1.offset) }
                    .map(\.element)
            }
            return group
        }
    }

    private static func titled(_ item: ConnectionReview.Item) -> ConnectionReview.Item {
        guard item.key.hasPrefix("sn:") else { return item }
        var item = item
        if item.entries.count > 1 {
            item.title = item.query
        } else if let only = item.entries.first {
            item.title = only.row.title
        }
        return item
    }
}

extension ConnectionReview {
    /// A later page read into the list
    public func adding(_ page: Page) -> ConnectionReview {
        var next = self
        next.groups = ReviewMerge.merge(groups, incoming: page.groups)
        next.nextCursor = page.nextCursor
        return next
    }

    /// A write's answer: `closed` leave, `open` asked again. The server's
    /// count drops by the closed keys still listed, so an item already
    /// closed at the tap isn't counted off twice
    public func settling(closed: [String], open: [Group] = []) -> ConnectionReview {
        var next = self
        let listed = Set(groups.flatMap { $0.items.flatMap { $0.entries.map(\.key) } })
        let keys = Set(closed)
        next.groups = ReviewMerge.merge(groups, incoming: open, closed: keys)
        next.count = max(0, count - keys.intersection(listed).count)
        return next
    }

    /// Skip all: the group's items leave; `closed` counts those not loaded too
    public func skippingAll(_ group: Group.Kind, closed: Int) -> ConnectionReview {
        var next = self
        next.groups = groups.map { $0.id == group ? Group(id: $0.id, items: [], name: $0.name, skipAll: $0.skipAll, what: $0.what) : $0 }
        next.count = max(0, count - closed)
        return next
    }

    /// One item's entries closed before the server answered (Skip and a
    /// fix close at once, the web's optimistic close)
    public func closing(_ item: Item) -> ConnectionReview {
        settling(closed: item.entries.map(\.key))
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
