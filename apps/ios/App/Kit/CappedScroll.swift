import SwiftUI

/// A scroll view that hugs its content up to `maxHeight` and scrolls past
/// it. One scroll view, measured once (`CappedHeightLayout`): a
/// `ViewThatFits` with a scrolling fallback built its content twice, so the
/// content's state (a stop confirmation, a picked episode) could reset when
/// it switched. While the content fits it doesn't scroll, so a drag on it
/// can move what holds it (a closed card's swipe-down, `cappedScrollFits`).
struct CappedScroll<Content: View>: View {
    let maxHeight: CGFloat
    enum Fit { case natural, opening, growing }
    var fit: Fit = .natural
    @ViewBuilder let content: Content

    @Environment(\.isScrollEnabled) private var outerScrollEnabled
    @State private var overflows = false
    @State private var opening: CGFloat?

    var body: some View {
        CappedHeightLayout(maxHeight: min(maxHeight, opening ?? .infinity)) {
            ScrollView {
                content
                    .heldHeight(fit == .growing, animatesGrowth: true)
                    // Turning this scroll view off leaves the content's own
                    // scrollers (season tabs) as they were.
                    .environment(\.isScrollEnabled, outerScrollEnabled)
                    .environment(\.cappedScrollFits, !overflows)
            }
            .modifier(KeepFootVisible(enabled: fit == .opening))
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .scrollDisabled(!overflows)
            .onScrollGeometryChange(for: Bool.self) { geometry in
                geometry.contentSize.height > geometry.containerSize.height + 0.5
            } action: { _, overflowing in
                overflows = overflowing
            }
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
            if fit == .opening, opening == nil, height > 0 { opening = height }
        }
    }
}

extension EnvironmentValues {
    /// True inside a `CappedScroll` whose content fits, so it isn't scrolling.
    @Entry var cappedScrollFits = false
}
