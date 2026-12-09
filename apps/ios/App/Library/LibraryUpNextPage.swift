import Core
import SwiftUI

/// Up next as a destination of its own (built next).
struct LibraryUpNextPage: View {
    let session: ProfileSession

    var body: some View {
        LibraryPagePlaceholder(title: LibraryDestination.upNext.title)
    }
}
