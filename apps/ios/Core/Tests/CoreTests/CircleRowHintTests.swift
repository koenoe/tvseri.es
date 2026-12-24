import Core
import Foundation
import Testing

/// Your circle's row on a series page reserves its box only when this device
/// knows its shape (the web's `data-show-circle`): it never guesses.
struct CircleRowHintTests {
    private static let series = 136_315

    @Test func aMemberWhoFollowsNobodyNeverGetsARowReserved() throws {
        var hint = CircleRowHint(member: "m1")
        hint.record(try Fixture.seriesMe(circle: ["favourite", "wants"]), seriesID: Self.series)
        hint.recordFollowing(count: 0)

        #expect(hint.reserve(seriesID: Self.series) == .nothing)
    }

    @Test func aSeriesWhoseLastAnswerHadTheRowReservesItsShape() throws {
        var hint = CircleRowHint(member: "m1")
        hint.record(try Fixture.seriesMe(circle: ["favourite", "wants", "watching"]), seriesID: Self.series)

        let reserve = hint.reserve(seriesID: Self.series)
        #expect(reserve == .row(CircleRowHint.Row(people: 3, taste: 2)))
        // A phone names one ("+2" after it), open wide two ("+1").
        if case let .row(row) = reserve {
            #expect(row.naming(maxNamed: 1) == (1, 2))
            #expect(row.naming(maxNamed: 2) == (2, 1))
        }
    }

    @Test func aFirstVisitReservesNothing() throws {
        var hint = CircleRowHint(member: "m1")
        hint.record(try Fixture.seriesMe(circle: ["favourite"]), seriesID: 1)

        #expect(hint.reserve(seriesID: Self.series) == .nothing)
        #expect(CircleRowHint(member: "m1").reserve(seriesID: Self.series) == .nothing)
    }

    @Test func anAnswerWithoutTheRowForgetsIt() throws {
        var hint = CircleRowHint(member: "m1")
        hint.record(try Fixture.seriesMe(circle: ["favourite"]), seriesID: Self.series)
        hint.record(try Fixture.seriesMe(circle: []), seriesID: Self.series)

        #expect(hint.reserve(seriesID: Self.series) == .nothing)
    }

    @Test func aStoredHintIsReadOnlyForItsMemberAndVersion() throws {
        let defaults = MemoryDefaults()
        var hint = CircleRowHint(member: "m1")
        hint.record(try Fixture.seriesMe(circle: ["favourite"]), seriesID: Self.series)
        hint.save(to: defaults)

        #expect(CircleRowHint.load(member: "m1", from: defaults) == hint)
        #expect(CircleRowHint.load(member: "m2", from: defaults) == nil)

        var old = hint
        old.v = CircleRowHint.version - 1
        old.save(to: defaults)
        #expect(CircleRowHint.load(member: "m1", from: defaults) == nil)

        CircleRowHint.clear(from: defaults)
        #expect(CircleRowHint.load(member: "m1", from: defaults) == nil)
    }
}
