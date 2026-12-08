import SwiftUI

// Provisional: part of Settings, which has no board yet.
/// The fonts' and packages' licences, as their licences ask: the text ships
/// with the app.
struct AcknowledgementsView: View {
    var transparentBackground = false

    var body: some View {
        List(Acknowledgement.all) { item in
            NavigationLink {
                LicenceView(item: item)
            } label: {
                LabeledContent(item.name, value: item.licence)
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(transparentBackground ? .hidden : .automatic)
        .containerBackground(.clear, for: .navigation)
        .navigationTitle(Text(.acknowledgements))
    }
}
