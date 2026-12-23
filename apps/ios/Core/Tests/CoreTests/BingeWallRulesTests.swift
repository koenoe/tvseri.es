import CoreGraphics
import Foundation
import Testing
@testable import Core

/// What to binge's rules, replayed from the cases the web wrote
/// (`contract/rules/binge-wall`): the wall's rectangles, its names and the
/// nights a pick takes.
struct BingeWallRulesTests {
    private struct Rule<Case: Decodable>: Decodable {
        let cases: [Case]
    }

    private static func cases<Case: Decodable>(_ name: String, _: Case.Type = Case.self) throws -> [Case] {
        try JSONDecoder().decode(Rule<Case>.self, from: Contract.data("rules/binge-wall/\(name).json")).cases
    }

    private struct LayoutCase: Decodable {
        struct Box: Decodable {
            let index: Int?
            let x, y, width, height: Double
        }

        struct Size: Decodable {
            let width, height: Double
        }

        struct Expected: Decodable {
            let nest: Box?
            let tiles: [Box]
        }

        let minutes: [Double]
        let nested: Bool
        let size: Size
        let expected: Expected
    }

    /// The fixture's numbers are rounded to two decimals.
    private static func isNear(_ box: LayoutCase.Box, _ frame: CGRect) -> Bool {
        zip([box.x, box.y, box.width, box.height], [frame.minX, frame.minY, frame.width, frame.height])
            .allSatisfy { abs($0 - $1) < 0.006 }
    }

    @Test func everyWallIsLaidOutAsTheWebs() throws {
        let cases = try Self.cases("layout", LayoutCase.self)
        #expect(cases.count >= 40)
        for c in cases {
            let layout = BingeWallLayout(c.minutes, in: CGSize(width: c.size.width, height: c.size.height), nested: c.nested)
            let label = "\(c.minutes) in \(c.size.width)×\(c.size.height)"
            #expect(layout.tiles.map(\.index) == c.expected.tiles.map(\.index), "\(label)")
            #expect(zip(c.expected.tiles, layout.tiles).allSatisfy { Self.isNear($0, $1.frame) }, "\(label)")
            #expect((layout.nest == nil) == (c.expected.nest == nil), "\(label)")
            if let nest = layout.nest, let expected = c.expected.nest {
                #expect(Self.isNear(expected, nest), "\(label): the shorter wall")
            }
        }
    }

    private struct NameCase: Decodable {
        struct Expected: Decodable {
            let heading, name, short: String
        }

        let country: String?
        let day: String
        let key: String
        let expected: Expected
    }

    @Test func everyWallIsNamedForTheViewersDayAndPlace() throws {
        for c in try Self.cases("names", NameCase.self) {
            let key = try #require(Home.BingeWall.Key(rawValue: c.key))
            let label = "\(c.key), \(c.day), \(c.country ?? "nowhere")"
            #expect(key.name(country: c.country, day: c.day) == c.expected.name, "\(label)")
            #expect(key.shortName(country: c.country, day: c.day) == c.expected.short, "\(label)")
            #expect(key.heading(country: c.country, day: c.day) == c.expected.heading, "\(label)")
        }
    }

    private struct CountryCase: Decodable {
        let country: String
    }

    @Test func theSouthernCountriesAreTheWebs() throws {
        #expect(Home.BingeWall.Key.southern == Set(try Self.cases("southern", CountryCase.self).map(\.country)))
    }

    private struct NightsCase: Decodable {
        struct Plan: Decodable {
            struct Expected: Decodable {
                let done, finish, finishDay, nightly: String
                let nights: Int
            }

            let perNight: Int
            let expected: Expected
        }

        let key: String
        let episodes: Int
        let minutes: Double
        let today: String
        let start, max: Int
        let plans: [Plan]
    }

    @Test func everyPlanEndsOnTheWebsNight() throws {
        for c in try Self.cases("nightsPlan", NightsCase.self) {
            let pace = NightsPace(try #require(Home.BingeWall.Key(rawValue: c.key)), episodes: c.episodes)
            #expect(pace.start == c.start, "\(c.key), \(c.episodes)")
            #expect(pace.most == c.max, "\(c.key), \(c.episodes)")
            for expected in c.plans {
                let plan = NightsPlan(episodes: c.episodes, minutes: c.minutes, perNight: expected.perNight, today: c.today)
                let label = "\(c.episodes) from \(c.today), \(expected.perNight) a night"
                #expect(plan.done == expected.expected.done, "\(label)")
                #expect(plan.finish == expected.expected.finish, "\(label)")
                #expect(plan.finishDay == expected.expected.finishDay, "\(label)")
                #expect(plan.nightly == expected.expected.nightly, "\(label)")
                #expect(plan.nights == expected.expected.nights, "\(label)")
            }
        }
    }
}
