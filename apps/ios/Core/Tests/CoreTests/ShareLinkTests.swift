import Core
import Foundation
import Testing

/// A series page's Share sends the website's link to the same page, as the
/// web's `showPath`: `/id/slug`, or `/id` without a slug.
@MainActor
struct ShareLinkTests {
    @Test func aSeriesSharesItsWebsitePage() throws {
        let series = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))

        let url = try #require(Harness().model().webURL(series.webPath))

        #expect(url.absoluteString == "https://api.test/\(series.id)/\(series.slug)")
    }

    @Test func withoutASlugItIsTheIdAlone() throws {
        var series = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))
        series.slug = ""

        #expect(series.webPath == "/\(series.id)")
    }
}
