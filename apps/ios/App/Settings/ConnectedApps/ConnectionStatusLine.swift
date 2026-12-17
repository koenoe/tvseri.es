import Core
import SwiftUI

/// A card's status line (the web's `ServiceStatusLine`): the server's dot
/// and words, the moment worded on this device's clock. White only while
/// it syncs as it should. A new line swaps in (`Swap`), its dot popping.
struct ConnectionStatusLine: View {
    let status: ConnectionCard.Status
    /// The receiving dot's colour
    let brand: String
    let now: Date

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let text = MiddleDot.keptWithPartBefore(status.line(now: now))
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
            StatusDot(kind: dot)
                // its middle on the line's x-height
                .alignmentGuide(.firstTextBaseline) { $0[.bottom] }
            ZStack(alignment: .topLeading) {
                Text(verbatim: text)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(status.strong ? 1 : 0.6))
                    .fixedSize(horizontal: false, vertical: true)
                    .id(text)
                    .transition(Swap.transition(reduceMotion: reduceMotion))
            }
        }
    }

    private var dot: StatusDot.Kind {
        switch status.dot {
        case .none: .none
        case .wait: .wait
        case .receiving: .receiving(Color(hex: brand, fallback: .white))
        case .paused: .paused
        case .dash: .dash
        }
    }
}
