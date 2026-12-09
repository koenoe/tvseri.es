import SwiftUI

/// One licence's full text, under its name.
struct LicenceView: View {
    let item: Acknowledgement

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            SettingsPageHeader(title: item.name, lede: item.licence)
            Text(verbatim: item.text)
                .font(.footnote.monospaced())
                .foregroundStyle(.white.opacity(0.6))
                .frame(maxWidth: .infinity, alignment: .leading)
                .textSelection(.enabled)
        }
    }
}
