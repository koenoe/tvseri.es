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
    @Environment(\.toastCenter) private var toast
    @State private var dismissed = false
    @State private var dismissing = false

    private struct PrewarmKey: Equatable {
        let next: SetupPart
        let isGhost: Bool
    }

    var body: some View {
        if dismissed {
            EmptyView()
        } else {
            cardBody
        }
    }

    private var cardBody: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        let isGhost = redactionReasons.isGhost
        let doneLabel = "\(setup.doneCount) of \(setup.total) done"
        let posters = effectivePosters
        let handle = effectiveHandle
        let dismissLabel = setup.next == .history ? "Finish without connecting" : "Skip setup"

        return HStack(alignment: .center, spacing: Spacing.s32) {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                eyebrow(doneLabel: doneLabel, isGhost: isGhost)

                VStack(alignment: .leading, spacing: Spacing.s6) {
                    Text(verbatim: setup.heading.isEmpty ? setup.title : setup.heading)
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

                if kitWide {
                    HStack(spacing: Spacing.s16) {
                        primaryCTA
                        dismissButton(label: dismissLabel, isGhost: isGhost)
                    }
                } else {
                    VStack(spacing: Spacing.s8) {
                        primaryCTA
                        dismissButton(label: dismissLabel, isGhost: isGhost)
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if kitWide {
                SetupPreviewStage(
                    next: setup.next,
                    posters: posters,
                    handle: handle,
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
                    SetupAuraView(next: setup.next, heroPoster: posters.first)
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

    private var primaryCTA: some View {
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

    private func dismissButton(label: String, isGhost: Bool) -> some View {
        Button {
            dismissing = true
            withAnimation(.snappy(duration: 0.24)) {
                dismissed = true
            }
            Task {
                let ok = await model.dismissWelcome()
                dismissing = false
                if !ok {
                    withAnimation(.snappy(duration: 0.24)) {
                        dismissed = false
                    }
                    toast?.show(String(localized: .saveFailed), isError: true)
                }
            }
        } label: {
            Text(verbatim: label)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
                .underline(!isGhost, color: .white.opacity(0.25))
                .padding(.vertical, Spacing.s4)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(dismissing || isGhost)
    }

    private var effectivePosters: [String] {
        if !setup.posters.isEmpty { return setup.posters }
        guard setup.next == .watching || setup.next == .watched else { return [] }
        let home = model.cached(.home)
        let preferred: Home.Kind = setup.next == .watching ? .spotlight : .topPicks
        let primary = home?.sections.first { $0.kind == preferred }?.items ?? []
        let pool = primary.count >= 3 ? primary : (home?.sections.flatMap(\.items) ?? [])
        return Array(pool.map(\.poster).filter { !$0.isEmpty }.prefix(3))
    }

    private var effectiveHandle: String? {
        if let handle = setup.handle, !handle.isEmpty { return handle }
        return model.me?.username
    }

    private func eyebrow(doneLabel: String, isGhost: Bool) -> some View {
        let title = HStack(spacing: 10) {
            Circle()
                .fill(isGhost ? Color.white.opacity(0.15) : Color.cyan)
                .frame(width: 8, height: 8)
                .shadow(color: isGhost ? .clear : Color.cyan.opacity(0.75), radius: 5)
            Text(verbatim: setup.title)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .fixedSize()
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
