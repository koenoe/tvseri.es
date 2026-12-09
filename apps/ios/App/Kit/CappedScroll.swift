import SwiftUI

/// A scroll view that hugs its content up to `maxHeight` and scrolls past
/// it. One scroll view, measured once (`CappedHeightLayout`): a
/// `ViewThatFits` with a scrolling fallback built its content twice, so the
/// content's state (a stop confirmation, a picked episode) could reset when
/// it switched. While the content fits it doesn't scroll, so a drag on it
/// can move what holds it (a closed card's swipe-down, `cappedScrollFits`).
struct CappedScroll<Content: View>: View {
    let maxHeight: CGFloat
    @ViewBuilder let content: Content

    @Environment(\.isScrollEnabled) private var outerScrollEnabled
    @State private var overflows = false

    var body: some View {
        CappedHeightLayout(maxHeight: maxHeight) {
            ScrollView {
                content
                    // Turning this scroll view off leaves the content's own
                    // scrollers (season tabs) as they were.
                    .environment(\.isScrollEnabled, outerScrollEnabled)
                    .environment(\.cappedScrollFits, !overflows)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .scrollDisabled(!overflows)
            .onScrollGeometryChange(for: Bool.self) { geometry in
                geometry.contentSize.height > geometry.containerSize.height + 0.5
            } action: { _, overflowing in
                overflows = overflowing
            }
        }
    }
}

extension EnvironmentValues {
    /// True inside a `CappedScroll` whose content fits, so it isn't scrolling.
    @Entry var cappedScrollFits = false
}
