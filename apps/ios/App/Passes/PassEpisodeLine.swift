import Core
import SwiftUI

/// An episode's chip and its name beside it on a pass's picture, on one
/// line; a name nobody knows leaves the chip alone. The largest type has the
/// name under the chip, on two.
struct PassEpisodeLine: View {
    let code: String?
    let name: String?

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s4)) : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.s8))
        if code != nil || name != nil {
            layout {
                if let code { PassCodeChip(code: code) }
                if let name {
                    Text(verbatim: name)
                        .kitFont(.meta, lineHeight: 18)
                        .foregroundStyle(.white)
                        .lineLimit(typeSize.isAccessibilitySize ? 2 : 1)
                }
            }
        }
    }
}

/// An episode's code on a pass: `caption` 600 on white/10, 22 tall, 7 in, r6
struct PassCodeChip: View {
    let code: String

    var body: some View {
        Text(verbatim: code)
            .kitFont(.caption, weight: .semibold)
            .monospacedDigit()
            .foregroundStyle(.white)
            // Whole, always: beside a name the row took a digit off it ("S02E…")
            .fixedSize()
            .padding(.horizontal, 7)
            .frame(minHeight: 22)
            .background(.white.opacity(0.1), in: .rect(cornerRadius: 6))
    }
}
