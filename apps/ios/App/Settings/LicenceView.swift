import SwiftUI

/// One licence's full text.
struct LicenceView: View {
    let item: Acknowledgement
    var inCard = false

    var body: some View {
        ScrollView {
            Text(verbatim: item.text)
                .font(.footnote.monospaced())
                .foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding()
                .textSelection(.enabled)
        }
        .modifier(LicenceNavChrome(inCard: inCard, title: item.name))
    }
}

private struct LicenceNavChrome: ViewModifier {
    let inCard: Bool
    let title: String

    func body(content: Content) -> some View {
        if inCard {
            content
        } else {
            content
                .navigationTitle(Text(verbatim: title))
                .toolbarTitleDisplayMode(.inline)
        }
    }
}
