import Core
import SwiftUI

/// The welcome's opening: scrollable words resting on the foot and the white
/// Start over `WelcomeCover`'s full-bleed backdrop and scrims. Set up later is
/// `WelcomeTopChrome`'s capsule, floating over the art.
struct WelcomeIntroView: View {
    let welcome: Welcome
    let top: WelcomeTop?
    let onStart: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Spacer(minLength: Spacing.s64)

                VStack(alignment: .leading, spacing: Spacing.s16) {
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
                .padding(.top, Spacing.s24)
            }
            .frame(maxWidth: wordsWidth, alignment: .leading)
            .padding(.horizontal, WelcomeLayout.introHorizontalInset(for: pose))
            .padding(.bottom, WelcomeLayout.introBottomInset(for: pose))
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize)
        // Words shorter than the window rest on its foot, in one layout
        // pass: no measured height fed back as a minimum.
        .defaultScrollAnchor(.bottom, for: .alignment)
    }

    private var wordsWidth: CGFloat {
        switch pose {
        case .closed: .infinity
        case .tall: 560
        case .wide: min(leadingPane ?? 490, 490)
        }
    }
}
