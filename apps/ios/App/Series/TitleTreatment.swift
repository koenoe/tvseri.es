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
                Text(series.title)
                    .kitFont(.display)
                    .foregroundStyle(.white)
                    .lineLimit(3)
                    .minimumScaleFactor(0.7)
            } else {
                Picture(series.art.logo, .logo)
                    .frame(maxWidth: size.width, alignment: .leading)
                    .frame(height: size.height)
            }
        }
        .accessibilityElement()
        .accessibilityLabel(series.title)
        .accessibilityAddTraits(.isHeader)
    }

    /// The web's logo box, scaled to the hero column.
    private var size: CGSize {
        pose == .closed ? CGSize(width: 260, height: 88) : CGSize(width: 320, height: 104)
    }
}
