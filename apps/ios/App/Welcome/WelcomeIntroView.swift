import Core
import SwiftUI

/// Spotlight opening of `Final · D · Stage`: full-bleed `HeroShade` over
/// today's top series, with `RankPill` above the display title, one sentence,
/// and `Start` leading into Step 1 (Services).
struct WelcomeIntroView: View {
    let welcome: Welcome
    let top: WelcomeTop?
    let onStart: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        GeometryReader { proxy in
            ZStack(alignment: .bottomLeading) {
                if let top, !top.backdrop.isEmpty {
                    VStack(spacing: 0) {
                        HeroShade(
                            kind: .spotlight,
                            backdrop: top.backdrop,
                            color: top.backdropColor ?? "",
                            includeReachInFrame: true,
                            height: min(proxy.size.height * 0.72, 620)
                        )
                        Spacer(minLength: 0)
                    }
                    .ignoresSafeArea()
                }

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
                        .frame(maxWidth: 480, alignment: .leading)

                    Button {
                        onStart()
                    } label: {
                        HStack(spacing: Spacing.s8) {
                            Text(verbatim: welcome.intro.start)
                            GlyphIcon(glyph: .arrowRight16, size: 15)
                                .accessibilityHidden(true)
                        }
                    }
                    .buttonStyle(.primaryCapsule(.lg, fullWidth: pose == .closed))
                    .frame(maxWidth: pose == .closed ? .infinity : 220)
                    .padding(.top, Spacing.s8)
                }
                .padding(.horizontal, Spacing.page)
                .padding(.bottom, pose == .wide ? Spacing.s48 : Spacing.s32)
                .frame(maxWidth: 680, alignment: .leading)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
        }
    }
}
