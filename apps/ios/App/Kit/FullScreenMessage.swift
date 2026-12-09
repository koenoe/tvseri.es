import SwiftUI

/// A screen that stands in for the whole app (the update screen): its words
/// in one reading column on the ground, the one primary action at its foot. It
/// fills the screen when the words fit and scrolls when they don't (the Duo's
/// short outer display, the accessibility text sizes), never truncating.
struct FullScreenMessage<Message: View, Action: View>: View {
    @ViewBuilder let message: Message
    @ViewBuilder let action: Action

    /// The visible height inside the safe area: the column's minimum, so the
    /// action sits at the foot until the words need more.
    @Environment(\.searchKeyboardLocked) private var searchKeyboardLocked
    @State private var visibleHeight: CGFloat = 0

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s32) {
                Spacer(minLength: 0)
                message
                Spacer(minLength: 0)
                action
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
            guard !searchKeyboardLocked else { return }
            visibleHeight = max(0, height)
        }
        .scrollBounceBehavior(.basedOnSize)
        .background(Color(.ground))
    }
}
