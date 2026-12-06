import Core
import Foundation
import Testing

struct URLSessionTransportTests {
    /// The screen cache is the one cache. A stubbed URLProtocol can't show
    /// URLSession caching (the protocol is handed the cached response and
    /// decides itself), so this checks the settings that keep a cache out.
    @Test func hasNoURLCacheAndNeverAnswersFromOne() {
        let configuration = URLSessionTransport.configuration()

        #expect(configuration.urlCache == nil)
        #expect(configuration.requestCachePolicy == .reloadIgnoringLocalCacheData)
    }
}
