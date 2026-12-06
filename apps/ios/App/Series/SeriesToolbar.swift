import Core
import SwiftUI

/// The series page's own actions after Back: one glass capsule [Share · ⋯]
/// (Menu · top-right per screen, A, owner 6 Dec), top right held tall and
/// under Back in the Duo's vertical bar. Share sends the website's page; ⋯
/// opens the Remote: a sheet closed and held tall, its popover open wide.
struct SeriesToolbar: ToolbarContent {
    let series: Series
    /// Open wide the Remote is this button's popover.
    @Binding var remotePopover: Bool
    let openRemote: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility

    var body: some ToolbarContent {
        ToolbarItemGroup(placement: .topBarTrailing) {
            if let url = model.webURL(series.webPath) {
                ShareLink(item: url, subject: Text(series.title)) {
                    Label(.share, glyph: .share22, bold: legibility == .bold)
                }
            }
            Button(action: openRemote) {
                Label(.moreActions(series.title), glyph: .more22, bold: legibility == .bold)
            }
            .popover(isPresented: $remotePopover, arrowEdge: .leading) {
                RemotePopover(series: series)
            }
        }
    }
}
