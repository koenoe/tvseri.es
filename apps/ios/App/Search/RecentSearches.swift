import Foundation
import Observation

/// The last series opened from search, newest first, kept on the device for
/// the empty field's Recent chips (the web's recent searches).
@Observable
final class RecentSearches {
    struct Item: Codable, Hashable, Identifiable {
        let id: Int
        let title: String
        let poster: String
    }

    private static let key = "search.recent"
    private static let limit = 4

    private(set) var items: [Item]

    init() {
        let data = UserDefaults.standard.data(forKey: Self.key)
        items = data.flatMap { try? JSONDecoder().decode([Item].self, from: $0) } ?? []
    }

    func add(_ item: Item) {
        items = Array(([item] + items.filter { $0.id != item.id }).prefix(Self.limit))
        if let data = try? JSONEncoder().encode(items) {
            UserDefaults.standard.set(data, forKey: Self.key)
        }
    }
}
