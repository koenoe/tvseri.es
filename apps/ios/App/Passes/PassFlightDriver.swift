import Core
import QuartzCore
import SwiftUI

/// Runs `PassFlight` on the display's clock for Settings' stack and its
/// opened pass, and reads where they sit. One per Settings, held by its
/// page. What moves reads its numbers in leaf modifiers (`PassMotionViews`),
/// so a frame runs those and no pass's body.
@Observable @MainActor
final class PassFlightDriver {
    /// Settings' page, the room every measure is taken in
    nonisolated static let space = "settings-passes"

    private(set) var flight = PassFlight()
    private(set) var path = PassFlightPath(stackTop: 0, step: 72, count: 0, openTop: 74, foot: 678, head: 90)
    /// The passes whose page is on, under way or open
    private(set) var pages: [String] = []
    /// How much of each page is made (`PassSchedule`)
    private(set) var parts = PassParts()
    @ObservationIgnored private var schedule = PassSchedule()
    /// The pass open and at rest: its page draws it, the stack doesn't
    private(set) var settled: String?
    /// Settings' bar is the opened page's
    private(set) var hasBar = false
    /// Reduce Motion, or a page with no pass in the stack: nothing travels,
    /// the page fades over the list (`fade`)
    private(set) var still = false
    private(set) var fade = 0.0
    private var fading: Fading?
    private enum Fading { case `in`, out }
    /// The opened pass has scrolled out of sight: the bar names it
    private(set) var isPassAway = false
    /// Its page has scrolled at all: its top fades out under the bar
    private(set) var isScrolled = false
    /// The opened page's own in the bar
    private(set) var bar = PassBarContent()
    @ObservationIgnored private var nextBar: PassBarContent?
    /// The day pressed on the opened pass's week (`WeekBars.Day.key`), drawn
    /// on the stack's own pass too as it goes back
    private var pressedDay: String?
    @ObservationIgnored private var asksReview: String?

    /// How far the opened page is scrolled, for the form a fold gives it
    @ObservationIgnored private var kept: PassScroll?
    /// A fold's page stands at its kept place, or as near as this form can:
    /// the place holds until the member scrolls, so the next fold has it
    @ObservationIgnored private var holdsKept = false
    @ObservationIgnored var reduceMotion = false {
        didSet { if reduceMotion != oldValue { stand() } }
    }
    /// The room Settings' passes move in (`PassStage`); drawn from only as a
    /// fold or a resize changes it
    var room = PassRoom() {
        didSet {
            guard room != oldValue else { return }
            if room.isBeside != oldValue.isBeside, kept != nil { holdsKept = true }
            refresh()
        }
    }
    @ObservationIgnored private var stackLeft = 0.0
    @ObservationIgnored let heights = PassHeights()
    @ObservationIgnored private var ids: [String]?
    @ObservationIgnored private var stackTop = 0.0
    @ObservationIgnored private var step = 72.0
    @ObservationIgnored private var scrolls: [String: Double] = [:]
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored private var lastTick: CFTimeInterval?
    @ObservationIgnored private var pullStart = 1.0
    /// Settings' own place follows: the pass to have open, or none
    @ObservationIgnored var onTurn: (String?) -> Void = { _ in }
    @ObservationIgnored private var tells = false

    #if DEBUG
    /// The latest Settings' own, for a test that pulls as a finger does
    static weak var latest: PassFlightDriver?
    /// Something moves, or a page is being made or taken away
    var isBusy: Bool { link != nil }
    /// Nothing is seen moving any more: the system's bar may change
    var isLanding: Bool { link == nil || flight.isLanding }
    #endif

    init() {
        #if DEBUG
        Self.latest = self
        #endif
        // Open wide a pass stands centred
        heights.onChange = { [weak self] in
            if let self, room.isBeside { refresh() }
        }
    }

    // MARK: What the views read

    func progress(_ id: String) -> Double {
        still ? (pages.contains(id) ? fade : 0) : flight.progress(id)
    }

    /// How far the list is gone
    var openness: Double { still ? fade : flight.openness() }

    func offset(_ index: Int, id: String) -> Double {
        still || pages.isEmpty ? 0 : path.offset(index, id: id, in: flight)
    }

    func offsetAcross(_ id: String) -> Double {
        still || pages.isEmpty ? 0 : path.offsetAcross(id, in: flight)
    }

    /// Open and at rest its page draws it; scrolled past the header it
    /// isn't in sight to begin with
    func isHidden(_ index: Int, id: String) -> Bool {
        guard !still, !pages.isEmpty else { return false }
        return isOnPage(id) || (path.isOutOfSight(index) && !pages.contains(id))
    }

    /// Its page draws the pass once it stands there
    func isOnPage(_ id: String) -> Bool { still || settled == id }

    /// The pages with `part` made, the newest on top
    func onStage(_ part: PassPart) -> [String] { parts.onStage(part, of: pages) }

    /// How much of the room for what only an opened pass has is there, all
    /// of it well before it lands. None where nothing travels: the page
    /// fades in over a pass that stays as it is
    func grown(_ id: String) -> Double { still ? 0 : min(1, max(0, progress(id) / Self.grownBy)) }
    private static let grownBy = 0.6

    /// How far in it is, once its room is there
    func filled(_ id: String) -> Double { still ? 0 : max(0, (progress(id) - Self.grownBy) / (1 - Self.grownBy)) }

    /// How far its foot has come down for it
    func growth(_ id: String) -> Double {
        let extra = heights[id].extra
        return extra == 0 ? 0 : extra * grown(id)
    }

    /// What's below the stack leaves with it
    var drop: Double { still || pages.isEmpty ? 0 : path.drop(flight.openness()) }

    /// The page's way to its pass: in the stack's place until it's open
    func pageOffset(_ id: String) -> CGSize {
        guard !still, settled != id, let index = ids?.firstIndex(of: id) else { return .zero }
        let left = 1 - flight.progress(id)
        return CGSize(width: -path.across * left, height: (path.rest(index) - path.openTop(id)) * left)
    }

    // MARK: The opened pass's own

    func day(_ id: String) -> String? {
        // The day first: every pass in the stack asks, and only a pressed
        // one is worth waking them for
        guard let pressedDay else { return nil }
        return pages.last == id ? pressedDay : nil
    }

    func press(day: String) { pressedDay = pressedDay == day ? nil : day }

    /// Opened by its Review: the block opens with it
    func openReview(_ id: String) { asksReview = id }

    func takeReview(_ id: String) -> Bool {
        guard asksReview == id else { return false }
        asksReview = nil
        return true
    }

    /// What the bar says: as the movement ends, while a pass is on its way
    func say(_ content: PassBarContent) {
        if link == nil { bar = content } else { nextBar = content }
    }

    /// The bar's button is the pass on show's, not the one before it
    var barIsItsOwn: Bool { nextBar == nil }

    // MARK: Measures

    /// The passes there are, in their order: none with nothing linked, nil
    /// while the answer isn't in
    func knows(_ ids: [String]?) {
        guard ids != self.ids else { return }
        self.ids = ids
        refresh()
        stand()
    }

    func measured(step: Double) {
        guard step != self.step else { return }
        self.step = step
        refresh()
    }

    /// The stack's corner in Settings' own room
    func measured(stack: CGPoint) {
        guard stack.y != stackTop || stack.x != stackLeft else { return }
        stackTop = stack.y
        stackLeft = stack.x
        refresh()
    }

    /// A pass's height once open: its room on its page until it's made
    func height(of id: String) -> CGFloat { heights[id].opened }

    /// `passHeight`: nil open wide, where the blocks scroll by themselves
    /// and the pass stands still. `isResized`: the page's room changed with
    /// it, as a fold stretches the form it's about to take away: the place
    /// kept is the one before (18 Dec)
    func scrolled(_ id: String, to offset: Double, passHeight: Double?, isResized: Bool = false) {
        guard settled == id || still else { return }
        if isResized, kept != nil { holdsKept = true }
        scrolls[id] = max(0, offset)
        if !holdsKept, target == id { kept = PassScroll(offset: max(0, offset), passHeight: passHeight) }
        let away = passHeight.map { offset > $0 } ?? false
        if away != isPassAway { isPassAway = away }
        let scrolled = offset > 0.5
        if scrolled != isScrolled { isScrolled = scrolled }
    }

    /// Where a fold's page starts: where the form before it had it
    func keptOffset(passHeight: Double?) -> Double? {
        holdsKept ? kept?.offset(under: passHeight) : nil
    }

    /// The member scrolls: from here the page's place is theirs again
    func takesScroll() { holdsKept = false }

    private var isAtTop: Bool { pages.last.map { (scrolls[$0] ?? 0) < 1 } ?? true }

    // MARK: Opening and closing

    /// The pass open or opening; none from the press that fades it out
    var target: String? { fading == .out ? nil : flight.target }

    /// Pressed: `id` open, or none. It moves in the next frame, Settings'
    /// place follows
    func turn(to id: String?) {
        show(id)
        follow()
    }

    private func follow() {
        if link == nil { onTurn(target) } else { tells = true }
    }

    /// `id` open, or none. `cut`: there at once (Settings opened on it)
    func show(_ id: String?, cut: Bool = false) {
        guard id != target else { return }
        if pressedDay != nil { pressedDay = nil }
        kept = nil
        holdsKept = false
        startsAtItsPlace(id)
        guard !cut else {
            fading = nil
            still = false
            begin()
            flight.aim(at: id, cut: true)
            publish(whole: true)
            return stand()
        }
        if reduceMotion || still || (id.map { ids?.contains($0) != true } ?? false) { return crossfade(to: id) }
        if link == nil { begin() }
        flight.aim(at: id)
        publish()
        run()
    }

    /// A page opened afresh starts at its top, the bar with it; one turned
    /// round keeps its place
    private func startsAtItsPlace(_ id: String?) {
        guard let id else { return }
        if !pages.contains(id) {
            scrolls[id] = 0
            path.scrolled[id] = 0
        }
        let offset = scrolls[id] ?? 0
        let away = !room.isBeside && offset > height(of: id)
        if away != isPassAway { isPassAway = away }
        if (offset > 0.5) != isScrolled { isScrolled = offset > 0.5 }
    }

    private func begin() {
        let next = PassFlightPath(
            stackTop: stackTop + room.bleed.top,
            step: step,
            count: ids?.count ?? 0,
            openTop: room.openTop,
            foot: room.height,
            head: room.bleed.top,
            // Open wide the pass stands still beside what scrolls
            scrolled: room.isBeside ? [:] : scrolls,
            openTops: room.isBeside ? Dictionary(uniqueKeysWithValues: (ids ?? []).map { ($0, (room.height - heights[$0].opened) / 2) }) : [:],
            across: room.isBeside ? PassRoom.besideLeft - (stackLeft + room.bleed.leading) : 0
        )
        if next != path { path = next }
    }

    /// Settings' room or the stack changed under an opened pass, or under
    /// one on its way: it goes on to where it lands now
    private func refresh() {
        if !pages.isEmpty { begin() }
    }

    /// Open and at rest, a pass that can't travel back stands still, its
    /// page ready to fade: Reduce Motion, or none of the stack's
    private func stand() {
        guard fading == nil, link == nil, let settled else { return }
        if fade != 1 { fade = 1 }
        let stays = reduceMotion || ids?.contains(settled) == false
        if still != stays { still = stays }
    }

    private func crossfade(to id: String?) {
        stop()
        still = true
        if let id {
            fading = .in
            flight.aim(at: id, cut: true)
            publish(whole: true)
            withAnimation(PassMotion.reducedIn) { fade = 1 } completion: { [self] in
                guard fading == .in else { return }
                fading = nil
                // Asked for before the stack had its place: it's there now,
                // and back travels
                stand()
            }
        } else {
            fading = .out
            withAnimation(PassMotion.reducedOut) { fade = 0 } completion: { [self] in
                guard fading == .out else { return }
                fading = nil
                flight.aim(at: nil, cut: true)
                still = false
                publish(whole: true)
            }
        }
    }

    /// The frame's one thing beside the movement
    private func make() {
        switch schedule.next(pages, says: nextBar != nil, tells: tells, isClosing: flight.target == nil, lands: flight.isLanding) {
        case .bar, .say:
            // Both in one: the system lays its bar out once
            if let next = nextBar, bar != next { bar = next }
            nextBar = nil
        case .tell:
            tells = false
            onTurn(target)
        case .parts: break
        }
        scheduled()
    }

    private func scheduled() {
        if schedule.parts != parts { parts = schedule.parts }
        if schedule.hasBar != hasBar { hasBar = schedule.hasBar }
    }

    private var isMaking: Bool { tells || nextBar != nil || !schedule.isDone(pages) }

    private func publish(whole: Bool = false) {
        let ids = flight.flyers.map(\.id)
        if ids != pages { pages = ids }
        if whole {
            schedule.cut(to: ids)
            scheduled()
        }
        let next = flight.settled
        if next != settled { settled = next }
        if ids.isEmpty {
            scrolls = [:]
            if !still, fade != 0 { fade = 0 }
            if isPassAway { isPassAway = false }
            if isScrolled { isScrolled = false }
        }
    }

    /// Settings is gone or covered: nothing here moves or tells. What was on
    /// its way is there at once, and said: stopped halfway, it stood there
    /// when Settings came back
    func leaves() {
        if link != nil {
            stop()
            flight.aim(at: flight.target, cut: true)
            if let next = nextBar { bar = next }
            nextBar = nil
            publish(whole: true)
            stand()
            if tells { onTurn(target) }
            tells = false
        }
        onTurn = { _ in }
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

    private func stop() {
        link?.invalidate()
        link = nil
    }

    @objc private func tick(_ link: CADisplayLink) {
        // The first frame only moves: the whole tree has just heard that a
        // pass is on its way (18 Dec: with a part beside it, or Settings'
        // place, it took 18 to 28 ms)
        let isFirst = lastTick == nil
        let seconds = link.targetTimestamp - (lastTick ?? link.timestamp)
        lastTick = link.targetTimestamp
        // A frame held up goes on from where it was, not where it would be
        flight.step(min(seconds, 1.0 / 30))
        if !isFirst { make() }
        publish()
        if !flight.isMoving, !isMaking { stop() }
    }

    /// Waits until nothing travels, and a moment more: an answer that lays a
    /// page out again lands after the movement, never in its last frame
    func rest() async {
        guard link != nil else { return }
        // Cancelled, a sleep returns at once: waiting on would hold the
        // main thread, and the movement with it
        while link != nil, !Task.isCancelled { try? await Task.sleep(for: .milliseconds(16)) }
        try? await Task.sleep(for: .milliseconds(60))
    }

    /// `id` is back in the stack: two seconds at most, a finger may have
    /// brought it back
    func left(_ id: String) async {
        for _ in 0..<120 {
            guard !Task.isCancelled, settled == id || link != nil else { return }
            try? await Task.sleep(for: .milliseconds(16))
        }
    }

    #if DEBUG
    /// `id` standing still `progress` of its way on, for the tests' pictures
    func freeze(_ id: String?, at progress: Double) {
        stop()
        flight = PassFlight()
        begin()
        flight.aim(at: id, cut: true)
        if id != nil, progress < 1 {
            flight.pull(from: progress, by: 0, way: 300)
        }
        publish(whole: true)
    }
    #endif

    // MARK: The finger

    /// Whether a finger can take a pass at all
    var isOpenOrMoving: Bool { !pages.isEmpty }

    /// Caught: a moving pass stops under the finger
    func touched() {
        guard flight.isMoving, !still else { return }
        flight.hold()
    }

    /// The finger left, or scrolls instead
    func untouched() {
        guard flight.held else { return }
        flight.letGo()
        run()
    }

    /// Whether the finger takes the pass: it's moving, or its page is at
    /// its top and the finger goes down; open wide, where the blocks scroll
    /// by themselves, it goes back to the right
    func takes(_ velocity: CGPoint) -> Bool {
        if flight.isMoving { return !still }
        guard settled != nil else { return false }
        if room.isBeside { return velocity.x > 0 && velocity.x > abs(velocity.y) }
        return isAtTop && velocity.y > 0 && velocity.y > abs(velocity.x)
    }

    /// A scroll waits to hear whether the finger takes the pass
    var mayTake: Bool { flight.isMoving || (settled != nil && (room.isBeside || isAtTop)) }

    /// The finger's way along the pass's
    func along(_ point: CGPoint) -> Double { room.isBeside ? point.x : point.y }

    func pullBegan() {
        guard let top = flight.top else { return }
        if link == nil { begin() }
        pullStart = flight.progress(top)
        guard !still, !reduceMotion else { return }
        flight.hold()
        publish()
        run()
    }

    func pulled(by distance: Double) {
        guard !still, !reduceMotion, let way else { return }
        flight.pull(from: pullStart, by: distance, way: way)
    }

    func pullEnded(by distance: Double, speed: Double) {
        guard let way else { return }
        guard !still, !reduceMotion else {
            // Nothing followed the finger: how far it went decides
            if distance + speed * 0.22 > way * 0.38 { turn(to: nil) }
            return
        }
        _ = flight.release(speed: speed, way: way)
        run()
        publish()
        follow()
    }

    private var way: Double? {
        guard let top = flight.top else { return nil }
        guard let index = ids?.firstIndex(of: top) else { return 300 }
        return path.way(index, id: top)
    }
}
