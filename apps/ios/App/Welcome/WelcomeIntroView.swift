import Core
import SwiftUI

/// Spotlight opening of `Final · D · Stage`, structured identically to
/// `SignedOutScreen` / `SignedOutWords`: bottom-pinned scrollable words +
/// primary `Start` capsule over `WelcomeCover`'s full-bleed backdrop and
/// scrims (dismissing / "Set up later" lives in the native toolbar `×`).
struct WelcomeIntroView: View {
    let welcome: Welcome
    let top: WelcomeTop?
    let onStart: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @State private var visibleHeight: CGFloat = 0

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Spacer(minLength: Spacing.s64)

                VStack(alignment: .leading, spacing: Spacing.s12) {
                    if let top {
                        RankPill(text: "\(top.label) · \(top.title)")
                    }

                    Text(verbatim: welcome.intro.title)
                        .kitFont(.display)
                        .foregroundStyle(.white)
                        .multilineTextAlignment(.leading)
                        .accessibilityAddTraits(.isHeader)

                    Text(verbatim: welcome.intro.body)
                        .kitFont(.body)
                        .foregroundStyle(.white.opacity(0.8))
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Button(action: onStart) {
                    HStack(spacing: Spacing.s8) {
                        Text(verbatim: welcome.intro.start)
                        GlyphIcon(glyph: .arrowRight16, size: 15)
                            .accessibilityHidden(true)
                    }
                }
                .buttonStyle(.primaryCapsule(.lg, fullWidth: pose == .closed))
                .padding(.top, 22)
            }
            .frame(maxWidth: wordsWidth, alignment: .leading)
            .padding(.horizontal, horizontalPadding)
            .padding(.bottom, bottomPadding)
            .frame(maxWidth: .infinity, minHeight: visibleHeight, alignment: .bottomLeading)
        }
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
            visibleHeight = max(0, height)
        }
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
        case .wide: min(leadingPane ?? 490, 490)
        }
    }
}
