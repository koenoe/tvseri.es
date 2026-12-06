import SwiftUI

/// One licence's full text.
struct LicenceView: View {
    let item: Acknowledgement

    var body: some View {
        ScrollView {
            Text(verbatim: item.text)
                .font(.footnote.monospaced())
                .foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding()
                .textSelection(.enabled)
        }
        .navigationTitle(Text(verbatim: item.name))
        .toolbarTitleDisplayMode(.inline)
    }
}
