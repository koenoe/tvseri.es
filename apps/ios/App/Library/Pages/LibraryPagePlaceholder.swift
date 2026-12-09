import SwiftUI

/// Stands in for a page the pages agent has yet to merge.
struct LibraryPagePlaceholder: View {
    let title: String

    var body: some View {
        Text(title)
            .kitFont(.title2)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color(.ground))
            .navigationTitle(title)
    }
}
