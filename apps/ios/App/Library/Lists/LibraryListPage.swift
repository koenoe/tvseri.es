import Core
import SwiftUI

/// One Library shelf as its own screen (built next).
struct LibraryListPage: View {
    let destination: LibraryDestination
    let session: ProfileSession

    var body: some View {
        LibraryPagePlaceholder(title: destination.title)
    }
}
