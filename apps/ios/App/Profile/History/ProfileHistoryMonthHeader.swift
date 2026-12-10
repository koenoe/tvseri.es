import Core
import SwiftUI

/// Web `MonthHeader` (`history/_components/MonthHeader.tsx`): `< md` the
/// month over its summary; `>= md` one row with a `2 pt white/8` rule.
/// Came from and Jump are the Library's Filter sheet, never pills here
/// (owner, 10 Dec: no doubled filter controls).
struct ProfileHistoryMonthHeader: View {
    let title: String
    let summary: String

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        if kitWide {
            HStack(alignment: .center, spacing: 14) {
                Text(title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)

                RoundedRectangle(cornerRadius: 2)
                    .fill(.white.opacity(0.08))
                    .frame(minWidth: 16, maxWidth: .infinity, maxHeight: 2)
                    .accessibilityHidden(true)

                Text(summary)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .padding(.vertical, Spacing.s12)
        } else {
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .kitFont(.body, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)

                Text(summary)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.vertical, 10)
        }
    }
}
