import Core
import SwiftUI

/// A pass page's row (spec §1.3): its name over its line, 64 at least
struct PassPageRow: View {
    let title: String
    let line: String
    var titleColour: Color = .white

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: title)
                .kitFont(.bodySm, weight: .medium, size: 15, lineHeight: 22)
                .foregroundStyle(titleColour)
            Text(verbatim: line)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, minHeight: 64 - 20, alignment: .leading)
        .padding(.vertical, 10)
        .accessibilityElement(children: .combine)
    }
}
