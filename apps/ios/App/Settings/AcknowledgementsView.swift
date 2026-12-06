import SwiftUI

// Provisional: part of Settings, which has no board yet.
/// The fonts' and packages' licences, as their licences ask: the text ships
/// with the app.
struct AcknowledgementsView: View {
    var body: some View {
        List(Acknowledgement.all) { item in
            NavigationLink {
                LicenceView(item: item)
            } label: {
                LabeledContent(item.name, value: item.licence)
            }
        }
        .listStyle(.insetGrouped)
        .navigationTitle(Text(.acknowledgements))
    }
}
