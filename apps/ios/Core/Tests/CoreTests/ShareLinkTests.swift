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

    /// A tile's Share before the series is in hand: the id alone, which the
    /// website sends on to the named page.
    @Test func aTileSharesItsSeriesByIdUntilTheAnswerIsIn() throws {
        let series = try JSONDecoder().decode(Series.self, from: Contract.data("app/series/the-bear.json"))

        #expect(Series.webPath(series.id, series: series) == series.webPath)
        #expect(Series.webPath(136_315, series: nil) == "/136315")
    }

    /// A face's Share: the person page's own path, else `/person/id`.
    @Test func aFaceSharesItsPersonPage() throws {
        let page = try JSONDecoder().decode(PersonPage.self, from: Contract.data("app/person/cranston.json"))

        #expect(PersonPage.webPath(page.id, page: page) == page.path)
        #expect(!page.path.isEmpty)
        #expect(PersonPage.webPath(17419, page: nil) == "/person/17419")
    }
}
