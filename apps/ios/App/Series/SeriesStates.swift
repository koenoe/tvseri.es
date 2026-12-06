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

/// The wall before its season answers: two tile ghosts.
struct WallSkeleton: View {
    var body: some View {
        HStack(spacing: Spacing.s12) {
            ForEach(0..<2, id: \.self) { _ in
                RoundedRectangle(cornerRadius: 12)
                    .fill(.white.opacity(0.05))
                    .aspectRatio(16 / 13, contentMode: .fit)
            }
        }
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
