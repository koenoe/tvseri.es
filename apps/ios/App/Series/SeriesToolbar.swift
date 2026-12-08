import Core
import SwiftUI

/// The series page's own actions after Back: one glass capsule [Share · ⋯]
/// (Menu · top-right per screen, A, owner 6 Dec), top right held tall and
/// under Back in the Duo's vertical bar. Mounted unconditionally on frame 0
/// (falling back to `/tv/:id` before `series` loads) so `[Share · ⋯]` appears
/// alongside Back during the push transition instead of popping in after load.
struct SeriesToolbar: ToolbarContent {
    let seriesID: Int
    let series: Series?
    let openRemote: () -> Void

    @Environment(AppModel.self) private var model

    var body: some ToolbarContent {
        let path = series?.webPath ?? "/\(seriesID)"
        let title = series?.title ?? ""
        ToolbarItemGroup(placement: .primaryAction) {
            if let url = model.webURL(path) {
                if title.isEmpty {
                    ShareLink(item: url)
                        .accessibilityLabel(Text(.share))
                } else {
                    ShareLink(item: url, subject: Text(title))
                        .accessibilityLabel(Text(.share))
                }
            }
            Button(action: openRemote) {
                Label(
                    title.isEmpty ? "More actions" : String(localized: .moreActions(title)),
                    systemImage: "ellipsis"
                )
            }
            .disabled(series == nil)
        }
    }
}
