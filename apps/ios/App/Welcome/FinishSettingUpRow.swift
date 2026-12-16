import Core
import SwiftUI

/// Finish setting up (matching web `SetupRow.tsx` Variant 2: `BAR_GLASS` +
/// poster colour aura): same `WebGlassChrome` surface and 12 pt corners as
/// `InProgressLane`, soft poster/brand colour bloom behind the right-hand
/// preview stage, five progress pills in the top eyebrow, step headline & copy,
/// and one solid white primary CTA into the Welcome flow at `setup.next`.
struct FinishSettingUpRow: View {
    let setup: AppSetup

    @Environment(AppModel.self) private var model
    @Environment(\.openWelcome) private var openWelcome
    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redactionReasons

    /// The eyebrow title's snapshot frame.
    static let titleFrameName = "finish-setting-up-title"

    private struct PrewarmKey: Equatable {
        let next: SetupPart
        let isGhost: Bool
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let isGhost = redactionReasons.isGhost
        // Every word, the posters and the handle are the server's.
        let doneLabel = setup.count

        HStack(alignment: .center, spacing: Spacing.s32) {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                eyebrow(doneLabel: doneLabel, isGhost: isGhost)

                VStack(alignment: .leading, spacing: Spacing.s6) {
                    Text(verbatim: setup.heading)
                        .kitFont(kitWide ? .title1 : .title2, weight: .semibold)
                        .foregroundStyle(.white)
                        .fixedSize(horizontal: false, vertical: true)

                    if !setup.body.isEmpty {
                        Text(verbatim: setup.body)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.76))
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(maxWidth: kitWide ? 420 : .infinity, alignment: .leading)
                    }
                }

                Button {
                    openWelcome(at: setup.next)
                } label: {
                    HStack(spacing: Spacing.s8) {
                        Text(verbatim: setup.action)
                        GlyphIcon(glyph: .arrowRight16, size: 14)
                    }
                }
                .buttonStyle(.primaryCapsule(.md, leadingIcon: false, fullWidth: !kitWide))
                .accessibilityLabel(Text(verbatim: setup.action))
                .accessibilityHint(Text(verbatim: setup.line))
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if kitWide {
                SetupPreviewStage(
                    next: setup.next,
                    posters: setup.posters,
                    handle: setup.handle,
                    preview: setup.preview,
                    isGhost: isGhost
                )
                .frame(width: 248, height: 172)
                .accessibilityHidden(true)
            }
        }
        .padding(kitWide ? Spacing.s24 : Spacing.s20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            ZStack {
                if !isGhost {
                    SetupAuraView(next: setup.next, heroPoster: setup.posters.first)
                        .clipShape(shape)
                }
                WebGlassChrome(shape: shape, tintOpacity: WebGlass.barTintOpacity, includeDropShadow: true)
            }
        }
        .monospacedDigit()
        .recordsSnapshotFrame("finish-setting-up")
        .task(id: PrewarmKey(next: setup.next, isGhost: isGhost)) {
            guard !isGhost else { return }
            await WelcomeSession.prewarm(model: model, target: setup.next)
        }
    }

    private func eyebrow(doneLabel: String, isGhost: Bool) -> some View {
        // The dot sits on the title's first line, so a title that wraps at
        // a large text size keeps it beside its opening words.
        let title = HStack(alignment: .top, spacing: 10) {
            Text(verbatim: " ")
                .kitFont(.title3)
                .hidden()
                .frame(width: 8)
                .overlay {
                    Circle()
                        .fill(isGhost ? Color.white.opacity(0.15) : Color.cyan)
                        .frame(width: 8, height: 8)
                        .shadow(color: isGhost ? .clear : Color.cyan.opacity(0.75), radius: 5)
                }
            // Wraps rather than truncating: `ViewThatFits` still picks the
            // row by the title's one-line width.
            Text(verbatim: setup.title)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .fixedSize(horizontal: false, vertical: true)
                .recordsSnapshotFrame(Self.titleFrameName)
        }

        let progress = HStack(spacing: Spacing.s12) {
            Text(verbatim: doneLabel)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.56))
                .fixedSize()

            SetupBars(bars: setup.bars, next: setup.next, isGhost: isGhost)
        }

        return ViewThatFits(in: .horizontal) {
            HStack(spacing: Spacing.s12) {
                title
                progress
            }
            VStack(alignment: .leading, spacing: Spacing.s8) {
                title
                progress
            }
        }
    }
}

/// Five progress pills in the eyebrow: white for done, glowing cyan for next,
/// subtle translucent white for remaining.
private struct SetupBars: View {
    let bars: [AppSetup.Bar]
    let next: SetupPart
    let isGhost: Bool

    var body: some View {
        HStack(spacing: 5) {
            ForEach(bars.indices, id: \.self) { index in
                let bar = bars[index]
                let isNext = !bar.done && bar.part == next
                Capsule()
                    .fill(fill(done: bar.done, isNext: isNext))
                    .frame(width: 18, height: 3.5)
                    .shadow(
                        color: !isGhost && isNext ? Color.cyan.opacity(0.7) : .clear,
                        radius: 4
                    )
            }
        }
        .accessibilityHidden(true)
    }

    private func fill(done: Bool, isNext: Bool) -> Color {
        if isGhost { return .white.opacity(0.1) }
        if done { return .white }
        if isNext { return .cyan }
        return .white.opacity(0.24)
    }
}
