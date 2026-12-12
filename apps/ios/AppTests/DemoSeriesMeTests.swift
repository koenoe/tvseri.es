import Core
import Testing
@testable import tvseries

/// The signed-in demo's series pages have the member's progress: an answer
/// to `…/series/:id/me` that isn't a `SeriesMe` locks the hero and the wall
/// ("Your progress didn’t load"), so the UI tests find no Mark pill.
@MainActor
struct DemoSeriesMeTests {
    /// The Bear, a Home tile's id (The Bear under that tile), a recorded
    /// series (its seasons are The Bear's), and `lateMarkFailure`.
    @Test(arguments: [136_315, 213_375, DemoRecordedSeries.stickID, DemoOutage.lateMarkFailure])
    func aMembersSeriesPageHasTheirProgress(id: Int) async {
        let model = DemoServices.model(.signedIn)
        let page = SeriesPage(id: id, region: "US", model: model)
        await page.load()
        #expect(!page.meFailed)
        #expect(page.me != nil)
    }
}
