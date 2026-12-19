import Foundation

/// A critically damped spring from 0 (a pass in its stack) to 1 (opened),
/// response 0.42 s: solved per frame, so its value and speed are always at
/// hand for a finger that catches it.
public struct PassSpring: Equatable, Sendable {
    public var value: Double
    /// Openings a second
    public var velocity = 0.0
    public var target: Double

    static let omega = 2 * Double.pi / 0.42

    public init(at value: Double, target: Double) {
        self.value = value
        self.target = target
    }

    public var atRest: Bool { value == target && velocity == 0 }

    /// What's left of the way is a point or three, and slow
    var isLanding: Bool { abs(value - target) < 0.005 && abs(velocity) < 0.1 }

    public mutating func step(_ seconds: Double) {
        let off = value - target
        let push = velocity + Self.omega * off
        let decay = exp(-Self.omega * seconds)
        value = target + (off + push * seconds) * decay
        velocity = (velocity - Self.omega * push * seconds) * decay
        if abs(value - target) < 0.0007, abs(velocity) < 0.02 {
            value = target
            velocity = 0
        }
    }
}

/// The passes on their way between the stack and the top: one spring each.
/// Every position is worked out from these numbers alone
/// (`PassFlightPath`), so a movement can be caught, turned round or pointed
/// at another pass at any moment without a jump.
public struct PassFlight: Equatable, Sendable {
    /// The passes away from the stack, the latest opened last
    public private(set) var flyers: [Flyer] = []
    /// The latest under the finger: its spring waits, the others go on home
    public private(set) var held = false

    public struct Flyer: Equatable, Sendable, Identifiable {
        public let id: String
        public var spring: PassSpring
    }

    public init() {}

    /// Let go this far on (projected `lookAhead` at the finger's speed), a
    /// pass stays open
    static let staysFrom = 0.62
    static let lookAhead = 0.22
    /// The shortest way a finger pulls a pass over
    static let shortestPull = 150.0

    /// The pass on its way to the top, or there
    public var target: String? { flyers.last { $0.spring.target == 1 }?.id }

    /// The pass a finger would take: the latest opened
    public var top: String? { flyers.last?.id }

    public var isMoving: Bool { held || flyers.contains { !$0.spring.atRest } }

    /// Every pass as good as where it goes: from here a frame held up isn't
    /// seen
    public var isLanding: Bool { !held && flyers.allSatisfy(\.spring.isLanding) }

    /// The pass open and at rest, every other home
    public var settled: String? {
        guard !held, flyers.count == 1, let top = flyers.last, top.spring.atRest, top.spring.value == 1 else { return nil }
        return top.id
    }

    public func progress(_ id: String) -> Double {
        flyers.first { $0.id == id }?.spring.value ?? 0
    }

    /// How far the furthest pass is on, `id` left out
    public func openness(without id: String? = nil) -> Double {
        flyers.filter { $0.id != id }.map(\.spring.value).max() ?? 0
    }

    /// `id` to the top, any other back; nil: all back. `cut`: at once
    public mutating func aim(at id: String?, cut: Bool = false) {
        held = false
        for index in flyers.indices { flyers[index].spring.target = 0 }
        if let id {
            var flyer = flyers.first { $0.id == id } ?? Flyer(id: id, spring: PassSpring(at: 0, target: 1))
            flyer.spring.target = 1
            flyers.removeAll { $0.id == id }
            flyers.append(flyer)
        }
        if cut {
            for index in flyers.indices { flyers[index].spring = PassSpring(at: flyers[index].spring.target, target: flyers[index].spring.target) }
        }
        land()
    }

    public mutating func step(_ seconds: Double) {
        for index in flyers.indices where !held || index != flyers.indices.last { flyers[index].spring.step(seconds) }
        if !held { land() }
    }

    /// Back in the stack
    private mutating func land() {
        flyers.removeAll { $0.spring.atRest && $0.spring.value == 0 }
    }

    // MARK: The finger

    /// A finger on a moving pass stops it where it is
    public mutating func hold() {
        guard let last = flyers.indices.last else { return }
        held = true
        flyers[last].spring.velocity = 0
    }

    /// The finger left without pulling: on as it was
    public mutating func letGo() {
        held = false
    }

    /// The top pass `distance` back down its `way`, from where it was taken
    public mutating func pull(from start: Double, by distance: Double, way: Double) {
        guard let last = flyers.indices.last else { return }
        held = true
        // Caught past an end (a fling overshoots), it stays where it was
        flyers[last].spring.value = min(max(1, start), max(min(0, start), start - distance / Self.way(way)))
    }

    /// Let go at `speed` points a second, down: whether the pass stays open.
    /// It goes on at the finger's speed
    public mutating func release(speed: Double, way: Double) -> Bool {
        guard let last = flyers.indices.last else { return false }
        held = false
        let velocity = -speed / Self.way(way)
        flyers[last].spring.velocity = velocity
        let stays = flyers[last].spring.value + velocity * Self.lookAhead > Self.staysFrom
        flyers[last].spring.target = stays ? 1 : 0
        for index in flyers.indices.dropLast() { flyers[index].spring.target = 0 }
        return stays
    }

    static func way(_ way: Double) -> Double { max(shortestPull, way) }
}

/// Where the stack and an opened pass sit, read as a movement starts, and
/// each pass's place for the springs' values: pure, so the same numbers
/// always draw the same picture.
public struct PassFlightPath: Equatable, Sendable {
    /// The stack's first pass, from the page's top
    public var stackTop: Double
    /// Each pass below the one before
    public var step: Double
    public var count: Int
    /// Where a pass's top is once opened
    public var openTop: Double
    /// Its own where they differ (open wide each stands centred)
    public var openTops: [String: Double]
    /// How far it goes sideways (open wide, to the left), else 0
    public var across: Double
    /// The page's foot: the others leave past it
    public var foot: Double
    /// What scrolls above it is out of sight
    public var head: Double
    /// How far each opened page had scrolled: its pass leaves from there
    public var scrolled: [String: Double]

    public init(stackTop: Double, step: Double, count: Int, openTop: Double, foot: Double, head: Double, scrolled: [String: Double] = [:], openTops: [String: Double] = [:], across: Double = 0) {
        self.stackTop = stackTop
        self.step = step
        self.count = count
        self.openTop = openTop
        self.foot = foot
        self.head = head
        self.scrolled = scrolled
        self.openTops = openTops
        self.across = across
    }

    /// The others are gone this far on
    static let othersGoneBy = 0.85
    /// Room for the shadow over the first pass
    static let shadowRoom = 24.0

    public func openTop(_ id: String) -> Double { (openTops[id] ?? openTop) - (scrolled[id] ?? 0) }

    public func rest(_ index: Int) -> Double { stackTop + Double(index) * step }

    /// The topmost pass in sight: all from it down leave together
    private var firstInSight: Int {
        guard step > 0 else { return 0 }
        return min(max(0, Int(((head - stackTop) / step).rounded(.down))), max(0, count - 1))
    }

    /// Wholly above the line the list scrolls under, its body under the
    /// next: nothing of it is in sight, nor should be as the others leave
    public func isOutOfSight(_ index: Int) -> Bool { index < firstInSight }

    /// How far the others go down
    public func drop(_ openness: Double) -> Double {
        let far = max(0, foot + Self.shadowRoom - max(rest(firstInSight), head - step))
        return far * min(1, max(0, openness) / Self.othersGoneBy)
    }

    /// A pass's way from its place in the stack: down with the others, and
    /// up to its opened place by its own spring
    public func offset(_ index: Int, id: String, in flight: PassFlight) -> Double {
        let place = rest(index)
        let down = index >= firstInSight ? drop(flight.openness(without: id)) : 0
        let own = flight.progress(id)
        return down + (openTop(id) - place - down) * own
    }

    /// Its way sideways, by the same spring
    public func offsetAcross(_ id: String, in flight: PassFlight) -> Double { across * flight.progress(id) }

    /// The way a finger pulls the pass at `index`: down, or back across
    public func way(_ index: Int, id: String) -> Double { across == 0 ? abs(rest(index) - openTop(id)) : abs(across) }
}
