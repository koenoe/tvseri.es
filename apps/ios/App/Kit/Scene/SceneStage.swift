import SwiftUI

/// A scene from a series with words at its foot, as sign-in and the offline
/// page draw it: the still over its ground, darkened under the words, one
/// tree in every pose. Open wide the credit moves to the far corner.
struct SceneStage<Still: View, Words: View>: View {
    let ground: Color
    var quote: String?
    let credit: String
    /// How much of the height the still takes from the top, for a picture
    /// whose subject would sit under the words at full height.
    var stillHeight: CGFloat = 1
    @ViewBuilder let still: Still
    @ViewBuilder let words: Words

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @State private var visibleHeight: CGFloat = 0

    var body: some View {
        ZStack(alignment: .topLeading) {
            ground.ignoresSafeArea()

            GeometryReader { proxy in
                shadedStill
                    .frame(width: proxy.size.width, height: proxy.size.height * stillHeight)
            }
            .ignoresSafeArea()
            .accessibilityHidden(true)

            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Spacer(minLength: Spacing.s64)
                    words
                        .frame(maxWidth: wordsWidth, alignment: .leading)
                }
                .padding(.horizontal, horizontalPadding)
                .padding(.bottom, bottomPadding)
                .frame(maxWidth: .infinity, minHeight: visibleHeight, alignment: .bottomLeading)
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .ignoresSafeArea(.keyboard)
            // The scroll view's own height is already the safe area's: its
            // content insets came off it a second time and lifted the words
            // a bar's height off the foot.
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
                visibleHeight = max(0, height)
            }
        }
        .ignoresSafeArea(.keyboard)
        .overlay(alignment: .bottomTrailing) {
            // Open wide the credit sits bottom-trailing while staying mounted across poses.
            StillCredit(quote: quote, credit: credit, alignment: .trailing)
                .frame(maxWidth: 340, alignment: .trailing)
                .padding(.trailing, Spacing.page)
                .padding(.bottom, 42)
                .opacity(pose == .wide ? 1 : 0)
                .accessibilityHidden(pose != .wide)
        }
        // The credit too: Search's keyboard rises in this window, and the
        // credit rode it up the still (`SearchNoJumpTests`).
        .ignoresSafeArea(.keyboard)
    }

    private var shadedStill: some View {
        still
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .clipped()
            .overlay {
                LinearGradient(
                    stops: [
                        .init(color: .black.opacity(0.5), location: 0),
                        .init(color: .black.opacity(0), location: 0.2),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
                LinearGradient(
                    stops: [
                        .init(color: ground.opacity(0.95), location: 0),
                        .init(color: ground.opacity(0.86), location: 0.32),
                        .init(color: ground.opacity(0), location: 0.64),
                    ],
                    startPoint: .leading,
                    endPoint: .trailing
                )
                .opacity(pose == .wide && !endsAboveFoot ? 1 : 0)
                LinearGradient(stops: footScrim, startPoint: .bottom, endPoint: .top)
            }
    }

    private var endsAboveFoot: Bool { stillHeight < 1 }

    /// Under the words; a still that ends above the foot fades into the
    /// ground at its own edge.
    private var footScrim: [Gradient.Stop] {
        let (edge, middle, clear): (Double, (opacity: Double, at: CGFloat), CGFloat) = if endsAboveFoot {
            (1, (0.86, 0.16), 0.52)
        } else if pose == .wide {
            (0.92, (0.46, 0.22), 0.44)
        } else {
            (1, (0.9, 0.36), 0.74)
        }
        return [
            .init(color: ground.opacity(edge), location: 0),
            .init(color: ground.opacity(middle.opacity), location: middle.at),
            .init(color: ground.opacity(0), location: clear),
        ]
    }

    private var horizontalPadding: CGFloat {
        switch pose {
        case .closed: Spacing.page
        case .tall: 36
        case .wide: 40
        }
    }

    private var bottomPadding: CGFloat {
        switch pose {
        case .closed: 30
        case .tall: Spacing.s32
        case .wide: 42
        }
    }

    private var wordsWidth: CGFloat {
        switch pose {
        case .closed: .infinity
        case .tall: 560
        case .wide: min(leadingPane ?? 470, 470)
        }
    }
}
