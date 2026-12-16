import SwiftUI

/// The services card's heading ("Popular in …", or "Matching …" while
/// filtering) with the count picked on its baseline.
struct WelcomeServicesHeading: View {
    let heading: String
    let count: String

    @Environment(\.pose) private var pose

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
            Text(verbatim: heading)
                .kitFont(pose == .closed ? .tileTitle : .body, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.9)
            Spacer(minLength: Spacing.s8)
            Text(verbatim: count)
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
        }
    }
}
