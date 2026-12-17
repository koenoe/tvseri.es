import Core
import Foundation
import Testing

/// The live card's week, replayed from the cases the web's own functions
/// wrote (`contract/rules/week-bars`)
struct WeekBarsTests {
    private struct Rule<Case: Decodable>: Decodable {
        let cases: [Case]
    }

    private struct WeekCase: Decodable {
        struct Day: Decodable {
            let count: Int
            let isToday: Bool
            let key: String
            let label: String
            let letter: String
        }

        let expected: [Day]
        let marks: [Double]
        let today: String
        let zone: String
    }

    private struct BarCase: Decodable {
        let busiest: Int
        let count: Int
        let expected: Double
        let tallest: Double
    }

    private struct NameCase: Decodable {
        let count: Int
        let expected: String
        let label: String
    }

    private func cases<Case: Decodable>(_ name: String, as: Case.Type) throws -> [Case] {
        try JSONDecoder().decode(Rule<Case>.self, from: Contract.data("rules/week-bars/\(name).json")).cases
    }

    @Test func weekOfMatchesTheWeb() throws {
        let cases = try cases("weekOf", as: WeekCase.self)
        #expect(!cases.isEmpty)
        for c in cases {
            let zone = try #require(TimeZone(identifier: c.zone))
            let parts = c.today.split(separator: "-").compactMap { Int($0) }
            let week = WeekBars.week(marks: c.marks.map { Date(timeIntervalSince1970: $0 / 1000) }, today: (parts[0], parts[1], parts[2]), zone: zone)
            #expect(week.map(\.key) == c.expected.map(\.key), "\(c.today) \(c.zone)")
            #expect(week.map(\.label) == c.expected.map(\.label))
            #expect(week.map(\.letter) == c.expected.map(\.letter))
            #expect(week.map(\.count) == c.expected.map(\.count), "\(c.today) \(c.zone) \(c.marks)")
            #expect(week.map(\.isToday) == c.expected.map(\.isToday))
        }
    }

    @Test func barHeightMatchesTheWeb() throws {
        for c in try cases("barHeight", as: BarCase.self) {
            #expect(WeekBars.barHeight(count: c.count, busiest: c.busiest, tallest: c.tallest) == c.expected, "\(c)")
        }
    }

    @Test func dayNameMatchesTheWeb() throws {
        for c in try cases("dayName", as: NameCase.self) {
            #expect(WeekBars.dayName(label: c.label, count: c.count) == c.expected)
        }
    }
}
