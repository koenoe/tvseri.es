import Core
import Foundation
import Testing
@testable import tvseries

/// Every fact line draws the icon the server names, from one table, never
/// one the app picks by the fact's kind or place.
@MainActor
struct FactIconTests {
    @Test func everyIconTheServerNamesHasItsGlyph() {
        let named = AppIcon.allCases.filter { $0 != .unknown }.map(\.glyph)
        #expect(!named.contains(nil))
        #expect(AppIcon.network.glyph == .network13)
        #expect(AppIcon.onAir.glyph == .onAir13)
        #expect(AppIcon.unknown.glyph == nil)
        // The network has no SF Symbol: it draws the web's own line glyph.
        #expect(Glyph.network13.symbol == nil)
    }

    /// The profile's answers send some facts as words alone: each takes the
    /// icon the website gives its kind, a status whatever TMDB calls it.
    @Test func aProfilesFactInWordsAloneTakesTheWebsIcon() {
        let favourites: [(String, Glyph)] = [
            ("1 season", .season13), ("Miniseries", .season13), ("23h 20m", .clock13), ("9h", .clock13),
            ("Returning", .onAir13), ("S02 renewed", .onAir13), ("In production", .onAir13),
            ("Ended", .flag13), ("Cancelled", .flag13),
            ("Finished Nov 3", .complete13), ("Up to date", .complete13), ("Watching S01", .eye13),
        ]
        for (fact, glyph) in favourites { #expect(ProfileFactGlyph.favourite(fact) == glyph, "\(fact)") }

        let hero: [(String, Glyph)] = [
            ("58m", .clock13), ("3 seasons, complete", .season13), ("34h", .clock13), ("Popular this week", .onAir13),
            ("Finished by 3 people you follow", .users13),
            ("Returning", .flag13), ("S02 renewed", .flag13), ("Cancelled", .flag13),
        ]
        for (fact, glyph) in hero { #expect(ProfileFactGlyph.hero(fact) == glyph, "\(fact)") }

        #expect(["2025", "2 seasons", "Crime"].map { ProfileFactGlyph.shared($0) } == [.calendar13, .season13, .tag13])
        #expect(ProfileFactGlyph.relation("You’re both up to date") == .complete13)
        #expect(ProfileFactGlyph.relation("You’re both watching") == .eye13)
    }

    @Test func aHomeTileDrawsTheServersIconNotOneForItsKind() throws {
        let json = #"""
        {"airDate":"","backdrop":"","color":"","facts":["HBO","Drama"],"id":1,"label":"","line":"","logo":"",
         "meta":[{"icon":"network","kind":"genres","text":"HBO"},{"icon":"sparkles","kind":"genres","text":"Drama"}],
         "poster":"","title":"A series"}
        """#
        let tile = try JSONDecoder().decode(Home.Tile.self, from: Data(json.utf8))

        #expect(tile.metaItems.map(\.glyph) == [.network13, nil])
        #expect(tile.metaItems.map(\.text) == ["HBO", "Drama"])
    }

    @Test func theHeroDrawsTheServersIcons() throws {
        let series = try JSONDecoder().decode(Series.self, from: Data(DemoSeriesData.series.utf8))

        #expect(HeroMetaRow.facts(for: series).map(\.glyph) == [.calendar13, .season13, .tag13])
    }

    /// The demo stack's answers carry the server's new fields, so a lenient
    /// list drops none of their tiles, cards or rows (the snapshots draw them).
    @Test func theDemoAnswersKeepEveryTileCardAndRow() throws {
        let home = try JSONDecoder().decode(Home.self, from: Data(DemoHomeData.home.utf8))
        let raw = try #require(JSONSerialization.jsonObject(with: Data(DemoHomeData.home.utf8)) as? [String: Any])
        let rawCounts = (raw["sections"] as? [[String: Any]] ?? []).map { ($0["items"] as? [Any])?.count ?? 0 }
        #expect(home.sections.map(\.items.count) == rawCounts)

        let overview = try JSONDecoder().decode(ProfileOverview.self, from: Data(DemoProfileData.overviewOwner.utf8))
        #expect(overview.owner?.upNext?.items.allSatisfy { !$0.facts.isEmpty } == true)
        #expect(overview.owner?.upNext?.items.isEmpty == false)

        let stats = try JSONDecoder().decode(ProfileStats.self, from: Data(DemoProfileData.statsCurrent.utf8))
        #expect(stats.shows?.items.map(\.months).contains("") == false)

        let history = try JSONDecoder().decode(ProfileHistory.self, from: Data(DemoProfileData.historyOwner.utf8))
        let rows = history.months.flatMap(\.days).flatMap(\.rows)
        #expect(!rows.isEmpty && rows.allSatisfy { $0.runtimeMinutes > 0 })

        for (name, season) in [("watched", DemoSeriesData.seasonWatched), ("next up", DemoSeriesData.seasonNextUp)] {
            let decoded = try JSONDecoder().decode(Season.self, from: Data(season.utf8))
            #expect(!decoded.line.isEmpty, "\(name)")
        }
    }
}
