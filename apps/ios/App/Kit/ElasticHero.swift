import SwiftUI

extension View {
    /// The elastic stretch every full-bleed hero shares (the series hero,
    /// Home's Spotlight): pulled down past the top of its vertical scroll
    /// view, the art stays pinned to the top edge and scales up from it to
    /// fill the gap, then rides the scroll view's own rubber band back. Read
    /// in `visualEffect`, so nothing polls the offset; a horizontal scroll
    /// around it (the Spotlight's deck) doesn't count, only the vertical one.
    func elasticHero() -> some View {
        visualEffect { content, proxy in
            let pull = max(0, proxy.frame(in: .scrollView(axis: .vertical)).minY)
            let scale = proxy.size.height > 0 ? 1 + pull / proxy.size.height : 1
            return content
                .scaleEffect(scale, anchor: .top)
                .offset(y: -pull)
        }
    }
}
