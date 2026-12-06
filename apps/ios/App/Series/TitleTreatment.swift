import Core
import SwiftUI

/// The series' title art, bottom-left on its art; its name in the display
/// face when TMDB has no logo. Either way VoiceOver reads the name as the
/// page's heading.
struct TitleTreatment: View {
    let series: Series

    @Environment(\.pose) private var pose

    var body: some View {
        // The logo, or the name when there's none or it fails, in the logo's
        // own box, so a missing or late logo moves nothing (the kit's TitleArt).
        TitleArt(logo: series.art.logo, title: series.title, variant: .hero, box: size, lines: pose == .wide ? 2 : 1)
            .accessibilityAddTraits(.isHeader)
    }

    /// The boards' logo box: 240 × 60 closed, 300 × 74 open.
    private var size: CGSize {
        pose == .closed ? CGSize(width: 240, height: 60) : CGSize(width: 300, height: 74)
    }
}
