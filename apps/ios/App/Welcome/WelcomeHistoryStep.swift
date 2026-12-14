import Core
import SwiftUI

/// Step 5 (Bring in the rest): on iOS, shows one website link card to Connected
/// apps without naming streaming services (App Review).
struct WelcomeHistoryStep: View {
    let welcome: Welcome
    let session: WelcomeSession

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.openURL) private var openURL

    var body: some View {
        GeometryReader { proxy in
            ScrollView {
                VStack(spacing: Spacing.s24) {
                    WelcomeStepHead(
                        title: welcome.history.title,
                        bodyText: welcome.history.body,
                        stepIndex: session.flow.index,
                        stepTotal: session.flow.steps.count,
                        stepLabel: session.flow.stepLabel ?? ""
                    )

                    Button {
                        if let url = model.webURL(welcome.history.link.path) {
                            openURL(url)
                        }
                    } label: {
                        HStack(spacing: Spacing.s16) {
                            linkBadge

                            VStack(alignment: .leading, spacing: Spacing.s4) {
                                Text(verbatim: welcome.history.link.title)
                                    .kitFont(.body, weight: .semibold)
                                    .foregroundStyle(.white)
                                    .multilineTextAlignment(.leading)
                                Text(verbatim: welcome.history.link.subtitle)
                                    .kitFont(.meta)
                                    .foregroundStyle(.white.opacity(0.65))
                                    .multilineTextAlignment(.leading)
                                    .fixedSize(horizontal: false, vertical: true)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)

                            GlyphIcon(glyph: .external16, size: 16)
                                .foregroundStyle(.white.opacity(0.6))
                                .accessibilityHidden(true)
                        }
                        .padding(Spacing.cardPad)
                        .settingsCard()
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(.isLink)

                    let picked = session.answered.compactMap { session.tile($0) }.filter { $0.state != nil }
                    if !picked.isEmpty {
                        VStack(alignment: .leading, spacing: Spacing.s12) {
                            Text(verbatim: "ON YOUR PROFILE SO FAR · \(picked.count)")
                                .kitFont(.overline)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                            WelcomeProfileRail(tiles: picked)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.top, Spacing.s8)
                    }
                }
                .padding(.horizontal, Spacing.page)
                .padding(.top, pose == .closed ? Spacing.s16 : 52)
                .padding(.bottom, Spacing.s16)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity, minHeight: proxy.size.height, alignment: .center)
            }
            .scrollEdgeEffectStyle(.soft, for: .top)
            .scrollEdgeEffectStyle(.soft, for: .bottom)
            .scrollIndicators(.hidden)
        }
    }

    private var linkBadge: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 12)
                .fill(.white.opacity(0.08))
            GlyphIcon(glyph: .plug18, size: 18)
                .foregroundStyle(.white.opacity(0.85))
        }
        .frame(width: 44, height: 44)
        .accessibilityHidden(true)
    }
}
