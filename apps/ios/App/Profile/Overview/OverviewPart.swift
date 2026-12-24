import Core
import SwiftUI

/// One of Overview's blocks, or the web's failed block in its place when this
/// build couldn't read its part of the answer (`ProfileOverview`'s sections
/// decode one by one).
struct OverviewPart<Value, Content: View>: View {
    let title: String
    let value: Value?
    let session: ProfileSession
    @ViewBuilder let content: (Value) -> Content

    @Environment(AppModel.self) private var model

    var body: some View {
        if let value {
            content(value)
        } else {
            RetryLine(message: "\(title) didn’t load.", minHeight: 120) {
                await session.retry(.overview, model: model)
            }
            .recordsSnapshotFrame("failed-\(title)")
        }
    }
}
