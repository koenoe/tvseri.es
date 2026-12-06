import Core
import SwiftUI

/// "This season didn't load." with Try again, as the web's inline failures.
struct RetryLine: View {
    let message: LocalizedStringResource
    let retry: () -> Void

    var body: some View {
        HStack(spacing: Spacing.s12) {
            Text(message)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
            Button(action: retry) {
                Text(.tryAgain).kitFont(.bodySm, weight: .medium)
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.capsule)
            .tint(.white)
        }
    }
}

/// The wall before its season answers (the web's `EpisodesSkeleton`): the
/// first row of tiles as ghosts in the wall's own frames (16:9 still and
/// the text's room), one closed and two side by side otherwise, one pulse.
struct WallSkeleton: View {
    @Environment(\.pose) private var pose

    var body: some View {
        HStack(alignment: .top, spacing: pose.gutter) {
            ForEach(0..<(pose == .closed ? 1 : 2), id: \.self) { _ in
                VStack(alignment: .leading, spacing: 0) {
                    Color.clear.aspectRatio(16 / 9, contentMode: .fit)
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        Ghost(shape: Capsule()).frame(width: 160, height: 14)
                        Ghost(shape: Capsule()).frame(maxWidth: .infinity).frame(height: 12)
                        Ghost(shape: Capsule()).frame(width: 120, height: 12)
                    }
                    .padding(Spacing.cardPad)
                }
                .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}

/// The season block before the series answers (the web's `SeasonLineGhost`
/// and `SeasonFactsGhost`): the menu's and the facts' boxes, the line's
/// row, then the wall's first tiles, in the block's own spacing.
struct SeasonGhost: View {
    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                HStack(spacing: Spacing.metaGap) {
                    Ghost(shape: Capsule()).frame(width: 96, height: 24)
                    Ghost(shape: Capsule()).frame(width: 180, height: 14)
                }
                .frame(minHeight: 44)
                Ghost(shape: Capsule()).frame(height: 4).frame(height: 36)
            }
            .ghostPulse()
            .accessibilityHidden(true)
            WallSkeleton()
        }
    }
}

/// No series to show: the web's 404 words, or a failed read with Try again.
struct SeriesFailure: View {
    let failure: SeriesPage.Failure
    let retry: () -> Void

    var body: some View {
        FullScreenMessage {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                Text(failure == .notFound ? .pageNotFound : .seriesUnavailable)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                if failure == .notFound {
                    Text(.notFoundBody)
                        .kitFont(.body)
                        .foregroundStyle(.white.opacity(0.8))
                }
            }
        } action: {
            if failure == .unavailable {
                Button(action: retry) { Text(.tryAgain) }
                    .buttonStyle(.primaryCapsule)
            }
        }
    }
}
