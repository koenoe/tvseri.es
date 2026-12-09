import Core
import SwiftUI

/// A shelf's own controls, held above its grid: select mode with the
/// selection, and whether Find is open. The member's in-page toolbar and
/// the Library's system toolbar both drive them.
@MainActor
@Observable
final class ProfileLibraryControls {
    var isSelecting = false {
        didSet { if !isSelecting { selection.clear() } }
    }
    var selection = LibrarySelection()
    var isFindOpen = false

    /// Another shelf: nothing selected or searched carries over.
    func reset() {
        isSelecting = false
        isFindOpen = false
    }
}
