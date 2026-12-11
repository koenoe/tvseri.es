@testable import Core
import Foundation
import Testing

/// The web's `pressGate.test.ts`, case for case: one press, one write.
@MainActor
struct PressGateTests {
    private let next = PressGate.Key.next(series: 1)
    private func episode(_ number: Int) -> PressGate.Key {
        .episode(series: 1, Episode.Ref(seasonNumber: 1, episodeNumber: number))
    }

    private func tap(_ taps: Int, _ x: Double = 100, _ y: Double = 200) -> PressGate.Info {
        PressGate.Info(x: x, y: y, taps: taps)
    }

    @Test func theSecondTapOfADoubleTapPressesNothingWhereverItLands() async {
        let gate = PressGate()
        let runs = Counter()
        #expect(gate.press(next, tap(1)) { runs.count += 1; return Task {} })
        await settle()
        // the first write has settled: the second tap is still not a press
        #expect(!gate.press(next, tap(2)) { runs.count += 1; return Task {} })
        #expect(!gate.press(episode(2), tap(2, 400, 400)) { runs.count += 1; return Task {} })
        #expect(runs.count == 1)
    }

    @Test func aControlIsInertWhileItsOwnWriteIsOutAndTakesANewPressAfter() async {
        let gate = PressGate()
        let write = Held()
        let runs = Counter()
        gate.press(next, tap(0)) { runs.count += 1; return Task { await write.wait() } }
        // a press with no touch (VoiceOver, a keyboard) again on the same control: ignored while out
        #expect(!gate.press(next, tap(0)) { runs.count += 1; return Task {} })
        write.settle()
        await settle()
        #expect(gate.press(next, tap(0)) { runs.count += 1; return Task {} })
        #expect(runs.count == 2)
    }

    @Test func aSingleTapWhereAPendingPressWasPressesNothing() async {
        let gate = PressGate()
        let write = Held()
        gate.press(episode(4), tap(1, 100, 200)) { Task { await write.wait() } }
        #expect(!gate.press(episode(5), tap(1, 103, 198)) { nil })
        write.settle()
        await settle()
        #expect(gate.press(episode(5), tap(1, 103, 198)) { nil })
    }

    @Test func quickPressesOnDifferentControlsElsewhereAllGoThrough() {
        let gate = PressGate()
        let write = Held()
        let runs = Counter()
        #expect(gate.press(episode(4), tap(1, 100, 200)) { runs.count += 1; return Task { await write.wait() } })
        #expect(gate.press(episode(5), tap(1, 400, 200)) { runs.count += 1; return Task { await write.wait() } })
        #expect(gate.press(episode(6), tap(0, 0, 0)) { runs.count += 1; return Task { await write.wait() } })
        #expect(runs.count == 3)
        write.settle()
    }

    @Test func aWriteThatFailsReArmsTheControl() async {
        let gate = PressGate()
        gate.press(next, tap(0)) { Task { await Task.yield() } }
        await settle()
        #expect(gate.press(next, tap(0)) { nil })
    }

    @Test func aPressWithNoWriteLeavesTheControlArmed() {
        let gate = PressGate()
        gate.press(next, tap(0)) { nil }
        #expect(gate.press(next, tap(0)) { nil })
    }

    @Test func aPressWithNoTouchHasNoSpot() {
        let gate = PressGate()
        let write = Held()
        #expect(gate.press(episode(4), tap(0, 100, 200)) { Task { await write.wait() } })
        #expect(gate.press(episode(5), tap(1, 100, 200)) { Task { await write.wait() } })
        // a press with no touch at all is keyed only
        #expect(gate.press(episode(6), nil) { Task { await write.wait() } })
        #expect(!gate.press(episode(6), nil) { nil })
        write.settle()
    }

    /// Lets a settled write's task finish and leave the gate.
    private func settle() async {
        for _ in 0..<20 { await Task.yield() }
    }
}

@MainActor
private final class Counter {
    var count = 0
}

/// A write that settles when the test says so.
@MainActor
private final class Held {
    private var settled = false
    private var waiting: [CheckedContinuation<Void, Never>] = []

    func wait() async {
        if settled { return }
        await withCheckedContinuation { waiting.append($0) }
    }

    func settle() {
        settled = true
        waiting.forEach { $0.resume() }
        waiting = []
    }
}
