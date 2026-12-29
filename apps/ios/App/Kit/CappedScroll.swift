import SwiftUI

nonisolated struct OpeningSize: Equatable, Sendable {
    let window: CGSize
    let typeSize: DynamicTypeSize
    let height: CGFloat
}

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
    @Environment(\.windowSize) private var windowSize
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var measured: OpeningSize?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let opening = measured.flatMap { $0.window == windowSize && $0.typeSize == typeSize ? $0.height : nil }
        CappedHeightLayout(maxHeight: min(maxHeight, opening ?? .infinity), fitsProposal: fit == .opening) {
            ScrollView {
                content
                    // Turning this scroll view off leaves the content's own
                    // scrollers (season tabs) as they were.
                    .environment(\.isScrollEnabled, outerScrollEnabled)
                    .environment(\.cappedScrollFits, !overflows)
            }
            .modifier(CardScrollPosition(enabled: fit == .opening))
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .scrollDisabled(!overflows)
            .onScrollGeometryChange(for: Bool.self) { geometry in
                geometry.contentSize.height > geometry.containerSize.height + 0.5
            } action: { _, overflowing in
                overflows = overflowing
            }
            .onScrollGeometryChange(for: CGFloat.self) { $0.contentSize.height } action: { _, height in
                guard fit == .growing, height > (opening ?? 0) else { return }
                let next = OpeningSize(window: windowSize, typeSize: typeSize, height: min(maxHeight, height))
                withAnimation(reduceMotion || opening == nil ? nil : DuoOverlayMotion.layout) { measured = next }
            }
            .frame(minHeight: fit == .growing ? opening : nil, alignment: .top)
        }
        .onGeometryChange(for: OpeningSize.self) { [windowSize, typeSize] proxy in
            OpeningSize(window: windowSize, typeSize: typeSize, height: proxy.size.height)
        } action: { next in
            if fit == .opening, opening == nil, next.height > 0 { measured = next }
        }
    }
}

extension EnvironmentValues {
    /// True inside a `CappedScroll` whose content fits, so it isn't scrolling.
    @Entry var cappedScrollFits = false
}
