import Core
import Foundation
import Testing

struct ScenesContractTests {
    private static let decoder = JSONDecoder()

    @Test(arguments: ["app", "app-future"])
    func everyScenesFixtureDecodes(_ generation: String) throws {
        let files = try Contract.files(generation, "scenes")
        #expect(!files.isEmpty)
        for file in files {
            #expect(throws: Never.self, "\(generation)/scenes/\(file.lastPathComponent)") {
                try Self.decoder.decode(AppScenes.self, from: Data(contentsOf: file))
            }
        }
    }

    @Test func bundledFallbackMatchesContractDefault() throws {
        let file = Contract.root.appending(path: "app/scenes/default.json")
        let contractDefault = try Self.decoder.decode(AppScenes.self, from: Data(contentsOf: file))
        #expect(AppScenes.bundledFallback == contractDefault)
        #expect(AppScenes.bundledFallback.signIn.code == "S04E01")
        #expect(AppScenes.bundledFallback.signIn.scenes.count == 12)
        #expect(AppScenes.bundledFallback.signIn.scenes.first?.id == "severance")
        #expect(AppScenes.bundledFallback.signIn.scenes.first?.backdrop == nil)
    }

    @Test func objectPositionParsesPercentAndKeywords() {
        #expect(CSSObjectPosition.parse("50% 38%") == CSSObjectPosition(x: 0.5, y: 0.38))
        #expect(CSSObjectPosition.parse("center 35%") == CSSObjectPosition(x: 0.5, y: 0.35))
        #expect(CSSObjectPosition.parse("52% 30%") == CSSObjectPosition(x: 0.52, y: 0.30))
        #expect(CSSObjectPosition.parse("left bottom") == CSSObjectPosition(x: 0, y: 1))
        #expect(CSSObjectPosition.parse("right top") == CSSObjectPosition(x: 1, y: 0))
        #expect(CSSObjectPosition.parse("nonsense") == .center)
        #expect(CSSObjectPosition.parse("150% -10%") == CSSObjectPosition(x: 1, y: 0))
    }

    @Test func signInSceneDeckShowsEverySceneBeforeRepeating() {
        struct FixedRNG: RandomNumberGenerator {
            var state: UInt64 = 0x1234_5678_9ABC_DEF0
            mutating func next() -> UInt64 {
                state = state &* 6364136223846793005 &+ 1442695040888963407
                return state
            }
        }

        var rng = FixedRNG()
        var tiny = SignInSceneDeck()
        #expect(tiny.advance(count: 0, using: &rng) == 0)
        #expect(tiny.advance(count: 1, using: &rng) == 0)

        // Every scene once per deck, and no repeat across a deck boundary.
        var deck = SignInSceneDeck()
        var shown: [Int] = []
        for _ in 0..<(12 * 20) {
            shown.append(deck.advance(count: 12, using: &rng))
        }
        for start in stride(from: 0, to: shown.count, by: 12) {
            #expect(Set(shown[start..<(start + 12)]) == Set(0..<12))
        }
        for (a, b) in zip(shown, shown.dropFirst()) {
            #expect(a != b)
        }

        // A different scene count starts a fresh, in-range deck.
        let next = deck.advance(count: 5, using: &rng)
        #expect((0..<5).contains(next))
    }

    @Test func signInSceneDeckSurvivesRelaunch() {
        let defaults = UserDefaults(suiteName: "SignInSceneDeckTests")!
        defaults.removePersistentDomain(forName: "SignInSceneDeckTests")
        var shown: [Int] = []
        for _ in 0..<12 {
            shown.append(SignInSceneDeck.next(count: 12, defaults: defaults))
        }
        #expect(Set(shown) == Set(0..<12))
        defaults.removePersistentDomain(forName: "SignInSceneDeckTests")
    }

    @Test func scenesPublicReadUsesETagAndSendsNoBearer() async throws {
        let h = Harness()
        try await h.signIn()
        let payload = AppScenes.bundledJSONData
        await h.server.answerAPI { request in
            if request.value(forHTTPHeaderField: "If-None-Match") == #""scenes-v1""# {
                return (304, ["ETag": #""scenes-v1""#], Data())
            }
            return (200, ["ETag": #""scenes-v1""#], payload)
        }

        let first = try await h.services.screens.load(.scenes)
        #expect(first == AppScenes.bundledFallback)
        let firstReq = try #require(await h.server.requests.last)
        #expect(firstReq.url?.path() == "/api/app/content/scenes")
        #expect(firstReq.value(forHTTPHeaderField: "Authorization") == nil)

        // Past the window in which a public answer stands without asking.
        h.clock.advance(by: ScreenLoader.publicFreshness + 1)
        let second = try await h.services.screens.load(.scenes)
        #expect(second == first)
        let secondReq = try #require(await h.server.requests.last)
        #expect(secondReq.value(forHTTPHeaderField: "If-None-Match") == #""scenes-v1""#)
    }
}
