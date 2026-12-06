import Core
import SwiftUI

/// The series' title art, bottom-left on its art; its name in the display
/// face when TMDB has no logo. Either way VoiceOver reads the name as the
/// page's heading.
struct TitleTreatment: View {
    let series: Series

    @Environment(\.pose) private var pose

    var body: some View {
        Group {
            if series.art.logo.isEmpty {
                // In the logo's own box, so a missing or late logo moves nothing.
                Text(series.title)
                    .kitFont(.display)
                    .foregroundStyle(.white)
                    .lineLimit(pose == .wide ? 2 : 1)
                    .minimumScaleFactor(0.4)
                    .frame(width: size.width, height: size.height, alignment: .bottomLeading)
            } else {
                Picture(series.art.logo, .logo)
                    .frame(width: size.width, height: size.height, alignment: .bottomLeading)
            }
        }
        .accessibilityElement()
        .accessibilityLabel(series.title)
        .accessibilityAddTraits(.isHeader)
    }

    /// The boards' logo box: 240 × 60 closed, 300 × 74 open.
    private var size: CGSize {
        pose == .closed ? CGSize(width: 240, height: 60) : CGSize(width: 300, height: 74)
    }
}
