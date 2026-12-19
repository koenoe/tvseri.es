@testable import Core
import Foundation
import Testing

/// What a page says when it has nothing to draw: offline only when it's the
/// phone's connection, never TMDB's "on a break" for it (the owner's Duo on
/// satellite, 19 Dec).
struct PageFailureTests {
    @Test(arguments: [URLError.Code.notConnectedToInternet, .networkConnectionLost, .dataNotAllowed, .internationalRoamingOff])
    func noConnectionIsOffline(_ code: URLError.Code) {
        #expect(PageFailure(.api(.transport(code)), connected: true) == .offline)
    }

    /// No answer is the phone's fault only when it has no path.
    @Test(arguments: [URLError.Code.timedOut, .cannotFindHost, .cannotConnectToHost, .dnsLookupFailed])
    func noAnswerIsOfflineOnlyWithoutAPath(_ code: URLError.Code) {
        #expect(PageFailure(.api(.transport(code)), connected: false) == .offline)
        #expect(PageFailure(.api(.transport(code)), connected: true) == .unavailable)
    }

    @Test func theServersOwnAnswersAreNeverOffline() {
        #expect(PageFailure(.api(.notFound), connected: false) == .notFound)
        #expect(PageFailure(.api(.serviceUnavailable(retryAfter: nil)), connected: false) == .unavailable)
        #expect(PageFailure(.undecodable, connected: false) == .unavailable)
    }

    @Test func theBodyNamesThePage() {
        let offline = AppScenes.bundledFallback.offline
        #expect(offline.body(for: "Home") == "Home needs a connection. It loads by itself once you’re back online.")
        #expect(offline.stills.count == 4)
    }
}
