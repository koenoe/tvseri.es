@testable import Core
import Foundation
import Testing

/// `GET /api/app/me/series-states`: the web's five states for a landing's
/// mark pair, worded by the server, and how the device's own presses win
/// over a read they came after (the web's `liveControlState`).
struct SeriesStatesTests {
    private func states(_ generation: String = "app") throws -> SeriesStates {
        try JSONDecoder().decode(SeriesStates.self, from: Contract.data(generation == "app" ? "app/series-states/member.json" : "app-future/series-states/new-fields.json"))
    }

    @Test func theFiveStatesDecodeWithTheirFaces() throws {
        let all = try states()
        #expect(all[250307]?.kind == .watching)
        #expect(all[250307]?.face == .init(label: "Continue S01E04", fact: "3 of 7"))
        #expect(all[250308]?.kind == .upToDate)
        #expect(all[233660]?.kind == .watchlist)
        #expect(all[225171]?.face == nil)
    }

    @Test func aLaterServersKindIsSkipped() throws {
        let future = try states("app-future")
        #expect(future[1396] == nil)
        #expect(future[250307]?.kind == .watching)
    }

    @Test func theServersFaceDrawsWhenTheDeviceAgrees() throws {
        let all = try states()
        let watching = MarkControlState.drawn(all[250307], local: .init(.started), seasons: "2 seasons")
        #expect(watching == .link(label: "Continue S01E04", fact: "3 of 7", kind: .watching))
        let upToDate = MarkControlState.drawn(all[250308], local: .init(.watched), seasons: "")
        #expect(upToDate == .link(label: "Up to date", fact: "Thu Nov 19", kind: .upToDate))
        #expect(MarkControlState.drawn(all[233660], local: .init(.watchlist), seasons: "") == .onWatchlist)
        // No face: the pair.
        #expect(MarkControlState.drawn(all[225171], local: .init(.new), seasons: "") == .pair)
        // The device knows nothing yet (no library): the server's.
        #expect(MarkControlState.drawn(all[250307], local: nil, seasons: "") == .link(label: "Continue S01E04", fact: "3 of 7", kind: .watching))
    }

    @Test func aPressAfterTheReadWins() throws {
        let all = try states()
        // Seen it on a new series, from this series' own press.
        #expect(MarkControlState.drawn(all[225171], local: .init(.watched, pressed: true), seasons: "4 seasons")
            == .link(label: "Finished", fact: "4 seasons", kind: .finished))
        // Removed from the watchlist: list changes win from the library alone.
        #expect(MarkControlState.drawn(all[233660], local: .init(.new), seasons: "") == .pair)
        #expect(MarkControlState.drawn(all[225171], local: .init(.watchlist), seasons: "") == .onWatchlist)
        // A library that only lags the read (no press here) keeps the server's progress.
        #expect(MarkControlState.drawn(all[250307], local: .init(.new), seasons: "") == .link(label: "Continue S01E04", fact: "3 of 7", kind: .watching))
    }

    @Test func withoutARead()  {
        // Signed out, loading, or a failed read: what the device knows.
        #expect(MarkControlState.drawn(nil, local: nil, seasons: "") == .pair)
        #expect(MarkControlState.drawn(nil, local: .init(.started), seasons: "") == .link(label: "Continue", fact: nil, kind: .watching))
        #expect(MarkControlState.drawn(nil, local: .init(.watched), seasons: "3 seasons") == .link(label: "Finished", fact: "3 seasons", kind: .finished))
        #expect(MarkControlState.drawn(nil, local: .init(.watchlist), seasons: "") == .onWatchlist)
        #expect(MarkControlState.drawn(nil, local: .init(.upToDate), seasons: "3 seasons") == .link(label: "Up to date", fact: nil, kind: .upToDate))
        let next = Episode.Ref(seasonNumber: 2, episodeNumber: 3)
        #expect(MarkControlState.drawn(nil, local: .init(.started, next: next), seasons: "") == .link(label: "Continue S02E03", fact: nil, kind: .watching))
    }

    @Test func aLandingAsksForItsSpotlightAndItsDecadeCards() throws {
        let theme = try JSONDecoder().decode(Landing.self, from: Contract.data("app/discover-landing/theme.json"))
        #expect(theme.markedSeriesIds == [100045])
        let decade = try JSONDecoder().decode(Landing.self, from: Contract.data("app/discover-landing/decade.json"))
        #expect(decade.markedSeriesIds.count == 11)
        let screen = Screen<SeriesStates>.seriesStates(decade.markedSeriesIds)
        #expect(screen.path == "/api/app/me/series-states")
        #expect(screen.queryItems.first?.value == decade.markedSeriesIds.map(String.init).joined(separator: ","))
    }
}
