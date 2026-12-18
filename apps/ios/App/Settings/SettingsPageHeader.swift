import SwiftUI

/// A Settings page's title and, where the web has one, its line.
struct SettingsPageHeader: View {
    let title: String
    var lede: String?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(title)
                .kitFont(.title1)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
                .modifier(SettingsHeadingScrolls(name: title))
            if let lede {
                Text(lede)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
