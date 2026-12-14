import Core
import SwiftUI

/// Finish setting up (matching web `SetupRow.tsx` on `EmptyState`): one calm
/// status row above Home's Continue watching and the profile's Up next while
/// any part of setup is open — icon disc, server title, unwrapped "next · n of
/// 5 done" subtitle, five progress segments, and a responsive `Continue` pill
/// (trailing on wide, stacked cleanly underneath on closed / narrow).
struct FinishSettingUpRow: View {
    let setup: AppSetup

    @Environment(AppModel.self) private var model
    @Environment(\.openWelcome) private var openWelcome

    var body: some View {
        ProfileEmptyState(
            glyph: .season13,
            title: setup.title,
            subtitle: setup.line,
            extra: {
                SetupBars(bars: setup.bars)
            },
            action: {
                Button(setup.action) { openWelcome(at: setup.next) }
                    .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                    .accessibilityHint(Text(verbatim: setup.line))
            }
        )
        .monospacedDigit()
        .recordsSnapshotFrame("finish-setting-up")
        .task(id: setup.next) {
            await WelcomeSession.prewarm(model: model, target: setup.next)
        }
    }
}

/// Five progress segments under the subtitle (`w-32` / 128 pt on web).
private struct SetupBars: View {
    let bars: [AppSetup.Bar]

    var body: some View {
        HStack(spacing: Spacing.s4) {
            ForEach(Array(bars.enumerated()), id: \.offset) { _, bar in
                Capsule()
                    .fill(bar.done ? Color.white : Color.white.opacity(0.14))
                    .frame(maxWidth: .infinity)
                    .frame(height: 4)
            }
        }
        .frame(width: 128)
        .accessibilityHidden(true)
    }
}
