import Core
import SwiftUI

/// A shelf's own controls, held above its grid: select mode with the
/// selection, driven by the list screen's system toolbar.
@MainActor
@Observable
final class ProfileLibraryControls {
    var isSelecting = false {
        didSet { if !isSelecting { selection.clear() } }
    }
    var selection = LibrarySelection()

    /// Another shelf: nothing selected carries over.
    func reset() {
        isSelecting = false
    }
}
