import Core

/// What the menu's rows say beside their names: the shelves' counts, from
/// any Library shelf answer (every shelf's count rides on each). A row no
/// answer speaks for says nothing rather than a guess.
struct LibraryMenuFacts: Equatable {
    var counts: [LibraryDestination: Int] = [:]

    init(counts: ProfileLibrary.Counts?) {
        if let counts {
            for destination in LibraryDestination.menu {
                if let shelf = destination.shelf {
                    self.counts[destination] = counts.count(for: shelf)
                }
            }
        }
    }
}
