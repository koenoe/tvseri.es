import SwiftUI

/// The series hero's art: the web's hero shade (`HeroShade`, show) on its
/// band (520 closed, 720 held tall, the first screen open wide), under the
/// side bar and the status bar.
///
/// Elastic: pulled down past the top, the art stays pinned to the top edge
/// and scales up from it to fill the gap, then rides the scroll view's own
/// rubber band back. Read in `visualEffect`, so nothing polls the offset.
struct HeroArt: View {
    let backdrop: String
    /// The API's page colour.
    let color: String
    let height: CGFloat

    var body: some View {
        HeroShade(kind: .show, backdrop: backdrop, color: color, height: height)
            .frame(maxWidth: .infinity)
            .visualEffect { content, proxy in
                let pull = max(0, proxy.frame(in: .scrollView(axis: .vertical)).minY)
                let scale = proxy.size.height > 0 ? 1 + pull / proxy.size.height : 1
                return content
                    .scaleEffect(scale, anchor: .top)
                    .offset(y: -pull)
            }
    }
}
