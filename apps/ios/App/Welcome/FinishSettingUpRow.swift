import Core
import SwiftUI

/// Finish setting up (the prototype's `setup-row`): one row above Home's
/// Continue watching and the profile's Up next while any part of the setup
/// is open: the server's title, its "next · n of 5 done" line, a bar per
/// part, and Continue, which opens the welcome at the first open part.
struct FinishSettingUpRow: View {
    let setup: AppSetup

    @Environment(\.openWelcome) private var openWelcome
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        let layout = dynamicTypeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s16))
            : AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s16))
        layout {
            HStack(alignment: .center, spacing: Spacing.s16) {
                GlyphIcon(glyph: .season13, size: 18)
                    .foregroundStyle(.white.opacity(0.8))
                    .accessibilityHidden(true)
                words
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)

            Button(setup.action) { openWelcome(at: setup.next) }
                .buttonStyle(.primaryCapsule(.sm))
                .accessibilityHint(Text(verbatim: setup.line))
        }
        .padding(.vertical, Spacing.s12)
        .padding(.leading, Spacing.s16)
        .padding(.trailing, Spacing.s12)
        .cardSurface()
        .recordsSnapshotFrame("finish-setting-up")
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            Text(setup.title)
                .kitFont(.tileTitle)
                .foregroundStyle(.white)
                .lineLimit(1)
            Text(setup.line)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(dynamicTypeSize.isAccessibilitySize ? 3 : 1)
            SetupBars(bars: setup.bars)
                .padding(.top, Spacing.s6)
        }
    }
}

/// A bar per part of the setup, lit once that part is done.
private struct SetupBars: View {
    let bars: [AppSetup.Bar]

    var body: some View {
        HStack(spacing: Spacing.s4) {
            ForEach(Array(bars.enumerated()), id: \.offset) { _, bar in
                Capsule()
                    .fill(bar.done ? Color.white : Color.white.opacity(0.14))
                    .frame(width: 22, height: 4)
            }
        }
        .accessibilityHidden(true)
    }
}
