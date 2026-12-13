import Core
import SwiftUI

/// The series page's own actions after Back (ACTION-AUDIT §0): the shared
/// Share (slot 4), then ⋯ for the Remote (slot 5), both trailing at high
/// priority, held tall top right and under Back in the Duo's vertical bar.
/// Mounted unconditionally on frame 0 (falling back to `/:id` before
/// `series` loads) so they appear alongside Back during the push transition
/// instead of popping in after load.
struct SeriesToolbar: ToolbarContent {
    let seriesID: Int
    let series: Series?
    let openRemote: () -> Void

    @Environment(AppModel.self) private var model

    var body: some ToolbarContent {
        let title = series?.title ?? ""
        ShareToolbarItem(url: model.webURL(Series.webPath(seriesID, series: series)), subject: title)
        ToolbarItem(placement: .topBarTrailing) {
            Button(action: openRemote) {
                Label(
                    title.isEmpty ? "More actions" : String(localized: .moreActions(title)),
                    systemImage: "ellipsis"
                )
            }
            .disabled(series == nil)
        }
        .visibilityPriority(.high)
    }
}
