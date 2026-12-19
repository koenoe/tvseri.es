/// What an opened page is made of, a part a frame, in the order they're
/// needed: its own copy of the pass shows last
public enum PassPart: Int, Sendable {
    case ground
    /// Four frames on: a scroll view in a navigation stack is the dearest
    /// part, and the first frames have the movement's own start (19 Dec)
    case scroll = 4
    /// The page's blocks, empty still: with their scroll view they were a
    /// frame missed at every opening (19 Dec)
    case page
    /// The first block, then its pictures: together they were a frame
    /// missed at nearly every opening (18 Dec)
    case block, pictures
    /// The blocks after it, a part each
    case blocks
    case head = 12, zone, week

    public static let blockCount = head.rawValue - blocks.rawValue + 1
    public static let count = week.rawValue + 1
}

/// How much of each page is made
public struct PassParts: Equatable, Sendable {
    private var made: [String: Int] = [:]

    public init() {}

    /// Every one whole
    public init(whole pages: [String]) {
        made = Dictionary(pages.map { ($0, PassPart.count) }) { $1 }
    }

    public var isEmpty: Bool { made.isEmpty }

    public func isMade(_ part: PassPart, of id: String) -> Bool { made[id, default: 0] > part.rawValue }

    /// A page's block, the fifth and any after it together
    public func isBlockMade(_ index: Int, of id: String) -> Bool {
        guard index > 0 else { return isMade(.block, of: id) }
        return made[id, default: 0] >= PassPart.blocks.rawValue + min(index, PassPart.blockCount - 1)
    }

    public func areWhole(_ pages: [String]) -> Bool { pages.allSatisfy { made[$0] == PassPart.count } }

    /// The pages with `part` made, the newest on top; under them those
    /// leaving
    public func onStage(_ part: PassPart, of pages: [String]) -> [String] {
        made.keys.filter { !pages.contains($0) && isMade(part, of: $0) }.sorted() + pages.filter { isMade(part, of: $0) }
    }

    /// Only `pages`, each whole
    func isExactly(_ pages: [String]) -> Bool { made.count == pages.count && areWhole(pages) }

    /// A part more of each of `pages`, one less of any other
    mutating func step(_ pages: [String]) {
        for id in pages { made[id] = min(PassPart.count, made[id, default: 0] + 1) }
        for (id, count) in made where !pages.contains(id) { made[id] = count > 1 ? count - 1 : nil }
    }
}

/// One thing a frame while a pass is on its way: a page made whole in the
/// frame of the tap held it up for 25 to 60 ms (18 Dec), so a frame makes one
/// part, while nothing of it shows yet, and takes one away once it's closed.
public struct PassSchedule: Equatable, Sendable {
    public private(set) var parts = PassParts()
    /// Settings' bar is the opened page's
    public private(set) var hasBar = false

    public enum Step: Equatable, Sendable {
        /// The bar changes, with the new page's words and button: the
        /// system lays all of it out again (20 to 50 ms, 19 Dec), so only
        /// as the movement ends
        case bar
        /// The bar has the new page's words and button
        case say
        /// Settings' own place follows
        case tell
        /// A part made or taken away
        case parts
    }

    public init() {}

    /// What the next frame does with `pages` on their way. `says`: the bar
    /// has something new; `tells`: Settings' place waits, which on the way
    /// back (`isClosing`) follows at once; `lands`: the movement is as good
    /// as over
    public mutating func next(_ pages: [String], says: Bool, tells: Bool, isClosing: Bool, lands: Bool) -> Step {
        if tells, isClosing { return .tell }
        if lands, isClosing || parts.areWhole(pages) {
            if hasBar == isClosing {
                hasBar.toggle()
                return .bar
            }
            if says { return .say }
            if tells { return .tell }
        }
        parts.step(pages)
        return .parts
    }

    /// Nothing left to make or take away
    public func isDone(_ pages: [String]) -> Bool { hasBar != pages.isEmpty && parts.isExactly(pages) }

    /// `pages` there at once
    public mutating func cut(to pages: [String]) {
        parts = PassParts(whole: pages)
        hasBar = !pages.isEmpty
    }
}
