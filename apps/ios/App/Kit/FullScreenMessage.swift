import SwiftUI

/// The layout the welcome and update screens share: their words in one
/// reading column on the ground, the one primary action at its foot. It
/// scrolls when the words don't fit (the Duo's short outer display, AX5).
struct FullScreenMessage<Message: View, Action: View>: View {
    @ViewBuilder let message: Message
    @ViewBuilder let action: Action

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
            .containerRelativeFrame(.vertical) { height, _ in height }
        }
        .scrollBounceBehavior(.basedOnSize)
        .background(Color(.ground))
    }
}
