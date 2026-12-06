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
