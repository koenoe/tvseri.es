import Core

/// What the menu's rows say beside their names, from answers the app already
/// holds: the owner's overview (Up next, In progress) and any Library shelf
/// answer (every shelf's count rides on each). A row no answer speaks for
/// says nothing rather than a guess.
struct LibraryMenuFacts: Equatable {
    var subtitles: [LibraryDestination: String] = [:]
    var counts: [LibraryDestination: Int] = [:]

    init(upNext: [HomeMe.ContinueItem]?, counts: ProfileLibrary.Counts?, username: String?) {
        if let upNext {
            if let head = upNext.first {
                subtitles[.upNext] = "\(head.title) \(head.code)"
                subtitles[.watching] = upNext.prefix(3).map(\.title).joined(separator: ", ")
            } else {
                subtitles[.upNext] = "Nothing in progress"
            }
        }
        if let counts {
            for destination in LibraryDestination.menu {
                if let shelf = destination.shelf {
                    self.counts[destination] = counts.count(for: shelf)
                }
            }
        }
        if let username, !username.isEmpty {
            subtitles[.profile] = "@\(username)"
        }
    }
}
