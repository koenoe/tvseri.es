import Core
import SwiftUI

/// A pass page's row: its name over its line, spaced as the Sync block's (a
/// block of one row has the same room; owner, 19 Dec), 64 at least
struct PassPageRow: View {
    let title: String
    let line: String
    var titleColour: Color = .white

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(verbatim: title)
                .kitFont(.bodySm, weight: .semibold, size: 15, lineHeight: 22)
                .foregroundStyle(titleColour)
            Text(verbatim: line)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, minHeight: 64 - 2 * Spacing.s12, alignment: .leading)
        .padding(.vertical, Spacing.s12)
        .accessibilityElement(children: .combine)
    }
}
