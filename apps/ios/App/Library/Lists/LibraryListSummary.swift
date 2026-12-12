import Core
import Foundation

/// The active filter under a list's large title (`X-list-*`): the status on
/// Watching, the sort, and what Find holds, as "Waiting to binge · Last
/// watched · “sev”".
enum LibraryListSummary {
    static func text(_ library: ProfileLibrary, status: ProfileLibrary.WatchingFilter?, query: String) -> String {
        var parts: [String] = []
        // A member's lens leads, as the web's chips sit first.
        if let with = withLabel(library.withFilter) {
            parts.append(with)
        }
        if library.shelf == .watching {
            parts.append(statusLabel(status))
        }
        if let sort = library.sorts.first(where: { $0.id == library.sort }) ?? library.sorts.first {
            parts.append(sort.label)
        }
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmed.isEmpty {
            parts.append("“\(trimmed)”")
        }
        return parts.joined(separator: " · ")
    }

    /// Anything set past the shelf's own way: a member's lens, a status,
    /// another sort than its first, or a Find. The Filter sheet's Reset
    /// shows only then.
    static func isActive(_ library: ProfileLibrary, status: ProfileLibrary.WatchingFilter?, query: String) -> Bool {
        let otherSort = library.sorts.first.map { $0.id != library.sort } ?? false
        let hasStatus = library.shelf == .watching && status != nil && status != .unknown
        let hasLens = withLabel(library.withFilter) != nil
        return hasLens || hasStatus || otherSort || !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    static func withLabel(_ with: ProfileLibrary.WithFilter?) -> String? {
        switch with {
        case .new: "New to you"
        case .shared: "You both"
        case nil, .unknown: nil
        }
    }

    static func statusLabel(_ status: ProfileLibrary.WatchingFilter?) -> String {
        switch status {
        case .waitingToBinge: "Waiting to binge"
        case .snoozed: "Snoozed"
        case nil, .unknown: "All"
        }
    }

    /// "1 series", "12 series", as the web's shelf header.
    static func count(_ total: Int) -> String {
        "\(total.formatted()) series"
    }
}
