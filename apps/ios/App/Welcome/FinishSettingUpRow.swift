import Core
import SwiftUI

/// Finish setting up (matching web `SetupRow.tsx` Variant 2: `BAR_GLASS` +
/// poster colour aura): same `WebGlassChrome` surface and 12 pt corners as
/// `InProgressLane`, soft poster/brand colour bloom behind the right-hand
/// preview stage, five progress pills in the top eyebrow, step headline & copy,
/// and one solid white primary CTA into the Welcome flow at `setup.next`.
struct FinishSettingUpRow: View {
    let setup: AppSetup

    @Environment(\.openWelcome) private var openWelcome
    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redactionReasons
    @Environment(AppModel.self) private var model
    @Environment(\.toastCenter) private var toast
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// The eyebrow title's snapshot frame.
    static let titleFrameName = "finish-setting-up-title"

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
        // After the CTA in reading order: drawn last
        .overlay(alignment: .topTrailing) {
            if !isGhost {
                // Centred on the eyebrow's first line: padding + 12 down
                SetupCloseButton(label: setup.close.label) { closeSetup(setup.close) }
                    .padding(.top, kitWide ? 22 : 18)
                    .padding(.trailing, kitWide ? 16 : 12)
            }
        }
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
        .prewarmsWelcome(at: setup.next, isGhost: isGhost)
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

        // 36 kept clear on the right for the ×, so the row is picked and
        // wraps within what's left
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
        .padding(.trailing, 36)
    }

    /// Setup ends for good (spec §1.9): the card leaves as what's under it
    /// moves up, the toast offers Undo, the stamp is sent at once
    private func closeSetup(_ close: AppSetup.Close) {
        withAnimation(reduceMotion ? nil : PassMotion.move) { model.setupClosed = true }
        toast?.show(close.toast, isError: false, undoLabel: close.undo) { [model, reduceMotion, toast] in
            withAnimation(reduceMotion ? nil : PassMotion.move) { model.setupClosed = false }
            if await !model.stampSetupClosed(false) { toast?.show(String(localized: .saveFailed), isError: true) }
        }
        Task {
            if await !model.stampSetupClosed(true) { toast?.show(String(localized: .saveFailed), isError: true) }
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
