import SwiftUI

/// An option of a connected card (the web's `OptionRow`): a title in body-sm
/// semibold and its line in meta white/60, with its control beside it. On a
/// phone the control goes under the text, unless the line is short
/// (`beside`: Sync now's); at the largest sizes it always does.
struct ConnectionOptionRow<Description: View, Control: View>: View {
    let title: Text
    var beside = false
    @ViewBuilder let description: Description
    @ViewBuilder let control: Control

    @Environment(\.kitWide) private var wide
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = wide || (beside && !typeSize.isAccessibilitySize)
            ? AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s16))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s12))
        return layout {
            text
            control
        }
    }

    private var text: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            title
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
            description
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
