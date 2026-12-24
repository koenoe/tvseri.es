import SwiftUI

/// A page that didn't load, with nothing kept to draw: what happened in one
/// reading column on the ground, Try again at its foot. It fills the screen
/// when the words fit and scrolls when they don't (the Duo's short outer
/// display, the accessibility text sizes), never truncating.
struct FullScreenMessage: View {
    private let title: LocalizedStringResource
    private let retry: () async -> Void

    /// The visible height inside the safe area: the column's minimum, so the
    /// action sits at the foot until the words need more.
    @State private var visibleHeight: CGFloat = 0

    init(_ title: LocalizedStringResource, retry: @escaping () async -> Void) {
        self.title = title
        self.retry = retry
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s32) {
                Spacer(minLength: 0)
                Text(title)
                    .kitFont(.title1)
                    .foregroundStyle(.white)
                    .recordsSnapshotFrame("message-words")
                Spacer(minLength: 0)
                TryAgainButton(.capsule(.md)) { await retry() }
                    .recordsSnapshotFrame("message-action")
            }
            .frame(maxWidth: Spacing.readingWidth, alignment: .leading)
            .frame(maxWidth: .infinity)
            .padding(.horizontal, Spacing.page)
            .padding(.vertical, Spacing.s24)
            .frame(minHeight: visibleHeight)
        }
        .ignoresSafeArea(.keyboard)
        .onScrollGeometryChange(for: CGFloat.self) { geometry in
            geometry.containerSize.height - geometry.contentInsets.top - geometry.contentInsets.bottom
        } action: { _, height in
            visibleHeight = max(0, height)
        }
        .scrollBounceBehavior(.basedOnSize)
        .background(Color(.ground))
    }
}
