import Testing
@testable import Core

/// What a pass's page is made of, a frame at a time
struct PassScheduleTests {
    private func run(_ schedule: inout PassSchedule, _ pages: [String], says: Bool = false, tells: Bool = false, isClosing: Bool = false) -> [PassSchedule.Step] {
        var (says, tells) = (says, tells)
        var steps: [PassSchedule.Step] = []
        while says || tells || !schedule.isDone(pages), steps.count < 60 {
            let step = schedule.next(pages, says: says, tells: tells, isClosing: isClosing, lands: true)
            if step == .say || step == .bar { says = false }
            if step == .tell { tells = false }
            steps.append(step)
        }
        return steps
    }

    /// A part a frame; once the page is whole and the pass lands the bar,
    /// its words with it, and Settings' place
    @Test func anOpeningDoesOneThingAFrame() {
        var schedule = PassSchedule()
        let steps = run(&schedule, ["a"], says: true, tells: true)
        #expect(steps == Array(repeating: .parts, count: PassPart.count) + [.bar, .tell])
        #expect(schedule.hasBar && schedule.parts.areWhole(["a"]))
    }

    /// Closed, Settings' place follows before the page is taken away
    @Test func aClosingTellsFirst() {
        var schedule = PassSchedule()
        schedule.cut(to: ["a"])
        #expect(schedule.next(["a"], says: false, tells: true, isClosing: true, lands: false) == .tell)
        #expect(run(&schedule, [], isClosing: true) == [.bar] + Array(repeating: .parts, count: PassPart.count))
        #expect(schedule == PassSchedule())
    }

    /// Turned round and pointed elsewhere at any frame, with the bar and
    /// Settings' place waiting or not, a page only ever changes by one part
    /// a frame, the bar speaks for whole pages alone, and it all ends with
    /// exactly the pages there are
    @Test(arguments: 0..<40)
    func anyOrderEndsWhole(_ seed: UInt64) {
        var random = SeededGenerator(seed: seed)
        var schedule = PassSchedule()
        var pages: [String] = []
        for _ in 0..<30 {
            pages = [[], ["a"], ["b"], ["a", "b"], ["b", "a"]].randomElement(using: &random) ?? []
            var says = Bool.random(using: &random), tells = Bool.random(using: &random)
            for _ in 0..<Int.random(in: 1...14, using: &random) {
                let before = schedule
                let lands = Bool.random(using: &random)
                let step = schedule.next(pages, says: says, tells: tells, isClosing: pages.isEmpty, lands: lands)
                // The system's bar never changes while something moves
                #expect(lands || (step != .bar && step != .say))
                for id in ["a", "b"] {
                    let change = Self.count(schedule.parts, id) - Self.count(before.parts, id)
                    #expect(abs(change) <= (step == .parts ? 1 : 0), "\(id) changed by \(change) in \(step)")
                    #expect(pages.contains(id) ? change >= 0 : change <= 0)
                }
                #expect(step == .bar || schedule.hasBar == before.hasBar)
                switch step {
                case .say:
                    #expect(says && schedule.parts.areWhole(pages))
                    says = false
                case .tell:
                    #expect(tells && (pages.isEmpty || schedule.parts.areWhole(pages)))
                    tells = false
                case .bar:
                    #expect(pages.isEmpty || schedule.parts.areWhole(pages))
                    says = false
                case .parts: break
                }
            }
        }
        let steps = run(&schedule, pages, says: true, tells: true, isClosing: pages.isEmpty)
        #expect(steps.count { $0 == .say || $0 == .bar } == 1 && steps.count { $0 == .tell } == 1)
        #expect(schedule.isDone(pages) && schedule.hasBar == !pages.isEmpty)
        #expect(Set(schedule.parts.onStage(.week, of: pages)) == Set(pages))
    }

    /// How many of `id`'s parts are made
    private static func count(_ parts: PassParts, _ id: String) -> Int {
        [PassPart.ground, .scroll, .pictures, .head, .zone, .week].count { parts.isMade($0, of: id) } + (0..<PassPart.blockCount).count { parts.isBlockMade($0, of: id) }
    }

    /// Blocks come one by one, the fifth and later ones together
    @Test func blocksAreMadeInOrder() {
        var parts = PassParts()
        for count in 1...PassPart.count {
            parts.step(["a"])
            for index in 0..<8 {
                #expect(parts.isBlockMade(index, of: "a") == (count > (index == 0 ? PassPart.block.rawValue : PassPart.pictures.rawValue + min(index, 4))))
            }
            // The first block's words, then its pictures, then the next
            if parts.isMade(.pictures, of: "a") { #expect(parts.isBlockMade(0, of: "a")) }
            if parts.isBlockMade(1, of: "a") { #expect(parts.isMade(.pictures, of: "a")) }
        }
        #expect(!parts.isMade(.ground, of: "b"))
    }

    // MARK: A fold

    @Test func aScrollKeepsItsBlockInTheNextForm() {
        let past = PassScroll(offset: 400, passHeight: 288)
        #expect(past.offset(under: nil) == 100)
        #expect(past.offset(under: 320) == 432)
        #expect(PassScroll(offset: 100, passHeight: nil).offset(under: 288) == 400)
        #expect(PassScroll(offset: 70, passHeight: nil).offset(under: nil) == 70)
        // The pass still in sight: as much of it
        let little = PassScroll(offset: 120, passHeight: 288)
        #expect(little.offset(under: 320) == 120 && little.offset(under: nil) == 0)
        #expect(PassScroll(offset: 0, passHeight: nil).offset(under: 288) == 0)
    }
}
