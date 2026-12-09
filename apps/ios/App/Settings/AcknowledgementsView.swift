import SwiftUI

// Provisional: part of Settings, which has no board yet.
/// The fonts' and packages' licences, as their licences ask: the text ships
/// with the app.
struct AcknowledgementsView: View {
    var transparentBackground = false
    var onSelectLicence: ((Acknowledgement) -> Void)? = nil

    var body: some View {
        List(Acknowledgement.all) { item in
            if let onSelectLicence {
                Button {
                    onSelectLicence(item)
                } label: {
                    HStack(spacing: Spacing.s8) {
                        LabeledContent(item.name, value: item.licence)
                        Image(systemName: "chevron.right")
                            .font(.footnote.weight(.semibold))
                            .foregroundStyle(.tertiary)
                    }
                }
                .foregroundStyle(.white)
            } else {
                NavigationLink {
                    LicenceView(item: item)
                } label: {
                    LabeledContent(item.name, value: item.licence)
                }
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(transparentBackground ? .hidden : .automatic)
        .modifier(AcknowledgementsNavChrome(inCard: onSelectLicence != nil))
    }
}

private struct AcknowledgementsNavChrome: ViewModifier {
    let inCard: Bool

    func body(content: Content) -> some View {
        if inCard {
            content
        } else {
            content
                .containerBackground(.clear, for: .navigation)
                .navigationTitle(Text(.acknowledgements))
        }
    }
}
