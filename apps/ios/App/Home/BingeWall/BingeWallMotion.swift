import Core
import QuartzCore
import SwiftUI

/// Runs What to binge on the display's clock: which length the wall is at,
/// and how far a pressed picture has grown. One per section, held in its
/// state, so a fold or a turn finds both where they were. What moves reads
/// its numbers in leaf modifiers (`BingeWallMotionViews`), so a frame runs
/// those and no tile's body.
@Observable @MainActor
final class BingeWallMotion {
    /// A pressed picture, kept whole: an answer that lands while it's open
    /// may not have it any more.
    struct Opened: Equatable {
        let key: Home.BingeWall.Key
        let pick: Home.BingeWall.Pick
    }

    /// Between the lengths: 0 the shortest wall, 1 the next.
    private(set) var zoom = 0.0
    /// The length it's nearest: its name, and the wall that can be pressed.
    private(set) var level = 0
    /// The longest wall whose pictures are wanted: the next one, and all of
    /// them once the wall has been reached for.
    private(set) var reach = 0
    /// From its tile (0) to the whole wall (1).
    private(set) var grown = 0.0
    private(set) var opened: Opened?
    /// Open or opening; false from the press that closes it.
    private(set) var isOpen = false
    /// Under Reduce Motion nothing travels: the walls and the card fade.
    private(set) var wallFade = 1.0
    private(set) var cardFade = 1.0

    /// The open card is at rest over the whole wall.
    private(set) var isCovered = false

    @ObservationIgnored var reduceMotion = false
    @ObservationIgnored private var keys: [Home.BingeWall.Key] = []
    @ObservationIgnored private var length = SettleSpring(at: 0, target: 0)
    @ObservationIgnored private var card = SettleSpring(at: 0, target: 0)
    /// Where a finger took the walls; their spring waits for it.
    @ObservationIgnored private var taken: Double?
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var lastTick: CFTimeInterval?

    private var last: Double { Double(max(0, keys.count - 1)) }

    /// The walls there are, shortest first: it stands on the weekend.
    init(_ keys: [Home.BingeWall.Key]) { shows(keys) }

    #if DEBUG
    /// The section on screen's own, for a test that folds Home under it.
    static weak var latest: BingeWallMotion?
    #endif

    /// Another answer's walls: it stays on the length it was at.
    func shows(_ keys: [Home.BingeWall.Key]) {
        guard keys != self.keys else { return }
        let wanted = self.keys.isEmpty ? .weekend : self.keys[min(level, self.keys.count - 1)]
        self.keys = keys
        length = SettleSpring(at: 0, target: 0)
        length.value = Double(keys.firstIndex(of: wanted) ?? 0)
        length.target = length.value
        taken = nil
        publish()
        reach = level + 1
    }

    private func reachForAll() {
        if reach < keys.count { reach = keys.count }
    }

    // MARK: The length

    /// To the wall at `index`, from wherever it is.
    func go(to index: Int) {
        let target = min(max(Double(index), 0), last)
        reachForAll()
        close()
        taken = nil
        guard target != length.target || !length.atRest else { return }
        guard !reduceMotion else { return fade(to: target) }
        length.target = target
        run()
    }

    func step(_ by: Int) { go(to: Int(length.target) + by) }

    /// A finger down on a moving wall stops it.
    func touched() {
        reachForAll()
        guard !length.atRest else { return }
        length.velocity = 0
        taken = length.value
    }

    /// It left without moving the wall: on as it was.
    func untouched() {
        guard taken != nil else { return }
        taken = nil
        run()
    }

    func take() -> Double {
        reachForAll()
        close()
        length.velocity = 0
        taken = length.value
        return length.value
    }

    /// Under the finger, one to one; past an end it gives less.
    func hold(at zoom: Double) {
        guard taken != nil else { return }
        length.value = BingeWallZoom.held(zoom, last: last)
        publish()
    }

    /// Let go at `speed` walls a second: on to the length that takes it to.
    func release(speed: Double) {
        guard taken != nil else { return }
        taken = nil
        let target = Double(BingeWallZoom.landing(from: length.value, speed: speed, last: last))
        guard !reduceMotion else { return fade(to: target) }
        length.velocity = speed
        length.target = target
        run()
    }

    private func fade(to target: Double) {
        length.target = target
        withAnimation(Swap.leave) { wallFade = 0 } completion: { [self] in
            // Taken by a finger meanwhile, it stays under it.
            if taken == nil {
                length = SettleSpring(at: length.target, target: length.target)
                publish()
            }
            withAnimation(Swap.arrive) { wallFade = 1 }
        }
    }

    // MARK: The picture

    /// Nothing opens off a wall on its way: its tiles aren't where they'll be.
    func open(_ pick: Home.BingeWall.Pick, of key: Home.BingeWall.Key) {
        guard taken == nil, length.atRest else { return }
        let next = Opened(key: key, pick: pick)
        // Another picture than the one on its way back: from its own tile.
        if opened?.pick.id != pick.id || opened?.key != key { card = SettleSpring(at: 0, target: 0) }
        opened = next
        isOpen = true
        card.target = 1
        if reduceMotion {
            card.value = 1
            card.velocity = 0
            cardFade = 0
            grown = 1
            withAnimation(Swap.arrive) { cardFade = 1 }
        } else {
            cardFade = 1
            grown = card.value
            run()
        }
    }

    func close() {
        guard isOpen else { return }
        isOpen = false
        isCovered = false
        card.target = 0
        guard reduceMotion else { return run() }
        withAnimation(Swap.leave) { cardFade = 0 } completion: { [self] in
            guard !isOpen else { return }
            card = SettleSpring(at: 0, target: 0)
            publish()
        }
    }

    // MARK: The clock

    private func run() {
        guard link == nil else { return }
        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
        link.add(to: .main, forMode: .common)
        self.link = link
        lastTick = nil
    }

    /// Gone from the screen: what was on its way is there at once.
    func leaves() {
        link?.invalidate()
        link = nil
        taken = nil
        length = SettleSpring(at: length.target, target: length.target)
        card = SettleSpring(at: card.target, target: card.target)
        publish()
    }

    @objc private func tick(_ link: CADisplayLink) {
        // A frame held up goes on from where it was, not where it would be.
        let seconds = min(link.targetTimestamp - (lastTick ?? link.timestamp), 1.0 / 30)
        lastTick = link.targetTimestamp
        if taken == nil { length.step(seconds) }
        card.step(seconds)
        publish()
        if taken != nil || length.atRest, card.atRest {
            link.invalidate()
            self.link = nil
        }
    }

    /// Only what changed: each number wakes the views that read it.
    private func publish() {
        if zoom != length.value { zoom = length.value }
        let nearest = Int(min(max(length.value.rounded(), 0), last))
        if nearest != level { level = nearest }
        if grown != card.value { grown = card.value }
        let covers = !reduceMotion && isOpen && card.value == 1
        if isCovered != covers { isCovered = covers }
        if card.atRest, card.value == 0, opened != nil { opened = nil }
    }
}
