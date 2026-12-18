import Foundation
import Testing
@testable import Core

/// A pass's movement between the stack and the top: continuous whatever
/// catches, turns or repoints it.
struct PassFlightTests {
    private let ids = (0..<10).map { "p\($0)" }
    private let path = PassFlightPath(stackTop: 180, step: 72, count: 10, openTop: 74, foot: 678, head: 90, scrolled: ["p2": 400])
    private static let frame = 1.0 / 120

    private func offsets(_ flight: PassFlight) -> [Double] {
        ids.enumerated().map { path.offset($0.offset, id: $0.element, in: flight) }
    }

    @Test func aPassOpensAndComesBackToItsOwnPlace() {
        var flight = PassFlight()
        flight.aim(at: "p3")
        var frames = 0
        while flight.isMoving, frames < 1000 { flight.step(Self.frame); frames += 1 }
        #expect(flight.settled == "p3")
        #expect(path.rest(3) + path.offset(3, id: "p3", in: flight) == path.openTop)
        // Every other pass in sight is past the foot
        for index in ids.indices where index != 3 {
            #expect(path.rest(index) + path.offset(index, id: ids[index], in: flight) >= path.foot)
        }
        flight.aim(at: nil)
        while flight.isMoving, frames < 2000 { flight.step(Self.frame); frames += 1 }
        #expect(flight == PassFlight())
        #expect(offsets(flight).allSatisfy { $0 == 0 })
    }

    /// Any order of taps, catches, pulls and releases, on any frame: what a
    /// person does never moves a pass itself, only the frames after do
    @Test(arguments: 0..<200)
    func nothingJumpsWhateverTheMemberDoes(_ seed: Int) {
        var random = Seeded(state: UInt64(seed) &+ 1)
        var flight = PassFlight()
        for _ in 0..<60 {
            let before = offsets(flight)
            let event = Int.random(in: 0..<6, using: &random)
            switch event {
            case 0, 1: flight.aim(at: ids.randomElement(using: &random))
            case 2: flight.aim(at: nil)
            case 3: flight.hold()
            case 4: flight.letGo()
            default:
                if let top = flight.top {
                    // Taken where it is: the first move is none
                    flight.hold()
                    flight.pull(from: flight.progress(top), by: 0, way: 300)
                    _ = flight.release(speed: .random(in: -2000...2000, using: &random), way: 300)
                }
            }
            for (old, new) in zip(before, offsets(flight)) {
                #expect(abs(old - new) < 0.5, "seed \(seed): an event moved a pass \(new - old)")
            }
            for _ in 0..<Int.random(in: 0..<20, using: &random) {
                let last = offsets(flight)
                flight.step(Self.frame)
                for (old, new) in zip(last, offsets(flight)) {
                    #expect(abs(old - new) < 90, "seed \(seed): a frame moved a pass \(new - old)")
                }
            }
        }
    }

    @Test func aPullFollowsTheFingerAndTheSpeedDecides() {
        var flight = PassFlight()
        flight.aim(at: "p5", cut: true)
        #expect(flight.settled == "p5")
        let way = path.way(5, id: "p5")
        flight.pull(from: 1, by: 100, way: way)
        #expect(flight.settled == nil)
        // One to one with the finger
        #expect(abs(path.rest(5) + path.offset(5, id: "p5", in: flight) - (path.openTop + 100)) < 0.001)
        #expect(stays(flight, at: 0, way: way))
        #expect(!stays(flight, at: 1200, way: way))
        flight.pull(from: 1, by: way * 0.4, way: way)
        #expect(!stays(flight, at: 0, way: way))
    }

    private func stays(_ flight: PassFlight, at speed: Double, way: Double) -> Bool {
        var flight = flight
        return flight.release(speed: speed, way: way)
    }

    private struct Seeded: RandomNumberGenerator {
        var state: UInt64
        mutating func next() -> UInt64 {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return state ^ (state >> 33)
        }
    }

    /// The list scrolled: a pass wholly above the header's line was never in
    /// sight, so it doesn't come down through the page with the others; one
    /// with any of its head showing does (18 Dec, a pass appeared mid-way)
    @Test func aPassScrolledOutOfSightStaysOut() {
        let path = PassFlightPath(stackTop: -320, step: 72, count: 10, openTop: 74, foot: 678, head: 90)
        for index in 0..<10 {
            #expect(path.isOutOfSight(index) == (path.rest(index) + 72 <= 90), "\(index) at \(path.rest(index))")
        }
        let rest = PassFlightPath(stackTop: 225, step: 72, count: 10, openTop: 74, foot: 678, head: 90)
        #expect(!(0..<10).contains { rest.isOutOfSight($0) })
    }
}
