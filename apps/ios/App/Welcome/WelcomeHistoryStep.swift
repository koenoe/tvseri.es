import Core
import SwiftUI

/// Step 5 (Bring in the rest): on iOS, shows one website link card to Connected
/// apps without naming streaming services (App Review).
struct WelcomeHistoryStep: View {
    let welcome: Welcome
    let session: WelcomeSession
    var onFinishWithoutConnecting: () async -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.openURL) private var openURL
    @State private var visibleHeight: CGFloat = 0
    @State private var dismissing = false

    var body: some View {
        ScrollView {
            VStack(spacing: WelcomeLayout.stepSpacing(for: pose)) {
                WelcomeStepHead(
                    title: welcome.history.title,
                    bodyText: welcome.history.body
                )

                Button {
                    if let url = model.webURL(welcome.history.link.path) {
                        openURL(url)
                    }
                } label: {
                    HStack(spacing: Spacing.s16) {
                        linkBadge

                        VStack(alignment: .leading, spacing: Spacing.s6) {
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
                    .padding(WelcomeLayout.cardPadding(for: pose))
                    .settingsCard()
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(.isLink)

                let picked = session.answered.compactMap { session.tile($0) }.filter { $0.state != nil }
                if !picked.isEmpty {
                    VStack(alignment: .leading, spacing: Spacing.s16) {
                        Text(verbatim: "ON YOUR PROFILE SO FAR · \(picked.count)")
                            .kitFont(.overline)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                        WelcomeProfileRail(tiles: picked)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, Spacing.s12)
                }

                Button {
                    dismissing = true
                    Task {
                        await onFinishWithoutConnecting()
                        dismissing = false
                    }
                } label: {
                    Text(verbatim: "Finish without connecting")
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .underline(true, color: .white.opacity(0.25))
                        .padding(.vertical, Spacing.s4)
                        .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .disabled(dismissing)
                .padding(.top, Spacing.s4)
            }
            .padding(.horizontal, WelcomeLayout.horizontalInset(for: pose, kitWide: kitWide))
            .padding(.top, WelcomeLayout.stepTopPadding)
            .padding(.bottom, 108)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity, minHeight: visibleHeight, alignment: .center)
        }
        .scrollIndicators(.hidden)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
            visibleHeight = max(0, height)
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
