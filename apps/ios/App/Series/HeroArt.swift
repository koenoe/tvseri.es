import SwiftUI

/// The series hero's art: the web's hero shade (`HeroShade`, show) on its
/// band (520 closed, 720 held tall, the first screen open wide), under the
/// side bar and the status bar.
///
/// Elastic (`elasticHero()`, shared with Home's Spotlight): pulled down past
/// the top, the art stays pinned and scales up from the top edge.
struct HeroArt: View {
    let backdrop: String
    /// The API's page colour.
    let color: String
    let height: CGFloat

    var body: some View {
        HeroShade(kind: .show, backdrop: backdrop, color: color, height: height)
            .frame(maxWidth: .infinity)
            .elasticHero()
    }
}
