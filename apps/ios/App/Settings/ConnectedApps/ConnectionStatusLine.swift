import Core
import SwiftUI

/// A card's status line (the web's `ServiceStatusLine`): the server's dot
/// and words, the moment worded on this device's clock. White only while
/// it syncs as it should.
struct ConnectionStatusLine: View {
    let status: ConnectionCard.Status
    /// The receiving dot's colour
    let brand: String
    let now: Date

    var body: some View {
        StatusLine(
            dot: StatusDot.Kind(status.dot, brand: brand),
            text: status.line(now: now),
            colour: .white.opacity(status.strong ? 1 : 0.6)
        )
    }
}
