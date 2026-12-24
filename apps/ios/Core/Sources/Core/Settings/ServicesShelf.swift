import Foundation

/// The Streaming services page's rules, as the web's
/// (`settings/_lib/servicesLine.ts`, `streaming-services/_lib/popular.ts`
/// and `moves.ts`).
public enum ServicesShelf {
    /// Where a Move menu row takes the service.
    public enum Move: Sendable, Equatable, CaseIterable {
        case top, up, down, bottom
    }

    public enum Fold: Sendable, Equatable {
        case none
        /// "Show all N": N is every unpicked service.
        case showAll(Int)
        case showFewer
    }

    public struct Popular: Sendable, Equatable {
        public var tiles: [StreamingService]
        public var fold: Fold
    }

    /// How many unpicked services show before "Show all N".
    static let visibleResting = 7
    /// The app's fold rule (`lib/fold.ts`): fold only past more than a row
    /// of three, so a short tail shows whole.
    static let foldOver = 3

    /// The list row's line: "United Kingdom · 3 services".
    public static func line(region: String?, services: [StreamingService]) -> String {
        let what: String? = switch services.count {
        case 0: region == nil ? nil : "none picked yet"
        case 1: services[0].name
        default: "\(services.count) services"
        }
        guard let region else { return what ?? "Pick your country and services" }
        return what.map { "\(region) · \($0)" } ?? region
    }

    // MARK: The same service

    /// Whether `list` holds `service`, under any region's id (the web's
    /// `holdsService`): TMDB gives some services another id per region, by
    /// the same name or as the same connectable service.
    public static func holds(_ list: [StreamingService], _ service: StreamingService) -> Bool {
        list.contains { isSame($0, service) }
    }

    private static func isSame(_ a: StreamingService, _ b: StreamingService) -> Bool {
        a.id == b.id
            || a.name.caseInsensitiveCompare(b.name) == .orderedSame
            || (a.connection != nil && a.connection == b.connection)
    }

    /// The region's services the member picked, by the region's own ids.
    public static func heldIDs(of providers: [StreamingService], by selected: [StreamingService]) -> Set<Int> {
        Set(providers.filter { holds(selected, $0) }.map(\.id))
    }

    /// The picks after a tap on `service`: without it, under every id it
    /// was picked by, or with it last.
    public static func toggled(_ service: StreamingService, in selected: [StreamingService]) -> [StreamingService] {
        holds(selected, service) ? selected.filter { !isSame($0, service) } : selected + [service]
    }

    /// The picks a region doesn't offer, in the member's order.
    public static func leftOut(_ selected: [StreamingService], by providers: [StreamingService]) -> [StreamingService] {
        selected.filter { !holds(providers, $0) }
    }

    /// The region's services with the `ids` first, each part in the
    /// region's order.
    public static func leading(_ ids: Set<Int>, in providers: [StreamingService]) -> [StreamingService] {
        providers.filter { ids.contains($0.id) } + providers.filter { !ids.contains($0.id) }
    }

    // MARK: Popular

    /// The region's services in TMDB's order, minus the picked ones (under
    /// any of their ids), narrowed by the filter; folded at 7 until "Show
    /// all" when more than 3 would hide. A filter shows every match.
    public static func popular(
        providers: [StreamingService],
        selected: [StreamingService],
        query: String,
        showAll: Bool
    ) -> Popular {
        let needle = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let matching = providers.filter { provider in
            !holds(selected, provider) && (needle.isEmpty || provider.name.lowercased().contains(needle))
        }
        guard needle.isEmpty, matching.count - visibleResting > foldOver else {
            return Popular(tiles: matching, fold: .none)
        }
        return showAll
            ? Popular(tiles: matching, fold: .showFewer)
            : Popular(tiles: Array(matching.prefix(visibleResting)), fold: .showAll(matching.count))
    }

    /// The Move menu's rows for the service at `index` of `count`: only the
    /// ones that move it, and none that repeats another.
    public static func moves(at index: Int, count: Int) -> [Move] {
        let last = count - 1
        return [
            index > 1 ? .top : nil,
            index > 0 ? .up : nil,
            index < last ? .down : nil,
            index < last - 1 ? .bottom : nil,
        ].compactMap(\.self)
    }

    public static func moved(_ list: [StreamingService], from index: Int, _ move: Move) -> [StreamingService] {
        let to = switch move {
        case .top: 0
        case .up: index - 1
        case .down: index + 1
        case .bottom: list.count - 1
        }
        return moved(list, from: index, to: to)
    }

    private static func moved(_ list: [StreamingService], from index: Int, to: Int) -> [StreamingService] {
        var next = list
        next.insert(next.remove(at: index), at: to)
        return next
    }

    // MARK: Dragging

    /// Where a row lifted from `from` lands, `translation` points down a list
    /// of `count` rows `pitch` apart: the place its middle is over.
    public static func dropIndex(from: Int, translation: Double, pitch: Double, count: Int) -> Int {
        guard pitch > 0, count > 0 else { return from }
        let steps = Int((translation / pitch).rounded())
        return min(max(from + steps, 0), count - 1)
    }

    /// The list with the lifted service set down at `to`. It may have
    /// changed while the row was up: gone from it, nothing moves; shorter,
    /// the place is its last.
    public static func dropped(_ list: [StreamingService], id: StreamingService.ID, at to: Int) -> [StreamingService] {
        guard let from = list.firstIndex(where: { $0.id == id }) else { return list }
        return moved(list, from: from, to: min(max(to, 0), list.count - 1))
    }

    /// How far the page scrolls in `seconds` while a dragged row's finger
    /// rests `finger` points down its `visible` part: up to 600 points a
    /// second at the very edges, none 64 points in. By time, so a 120 Hz
    /// screen scrolls no faster than a 60 Hz one.
    public static func edgeScroll(finger: Double, visible: Double, seconds: Double) -> Double {
        let zone = 64.0
        let depth: Double = if finger < zone {
            -(zone - max(finger, 0)) / zone
        } else if finger > visible - zone {
            (finger - (visible - zone)) / zone
        } else {
            0
        }
        return depth * 600 * seconds
    }

    /// How far the row at `index` steps aside while the one lifted from
    /// `from` is over `to`: a place up or down for each row it has passed.
    public static func shift(at index: Int, from: Int, to: Int, pitch: Double) -> Double {
        if from < index, index <= to { return -pitch }
        if to <= index, index < from { return pitch }
        return 0
    }
}
