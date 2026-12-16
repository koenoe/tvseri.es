import Core
import SwiftUI

/// Opens the welcome as the shell's full-screen cover, at a part's step
/// (Finish setting up's Continue, an empty state's button) or from its
/// opening. The shell sets it once over every tab, as `openSettings`.
struct OpenWelcomeAction: Equatable {
    /// Who answers (the shell's presenter): two values from one owner are equal,
    /// so a body that sets them again never invalidates readers.
    var owner: ObjectIdentifier?
    let open: @MainActor (SetupPart?) -> Void

    @MainActor func callAsFunction(at part: SetupPart? = nil) {
        open(part)
    }

    static func == (lhs: OpenWelcomeAction, rhs: OpenWelcomeAction) -> Bool {
        lhs.owner == rhs.owner
    }
}

extension EnvironmentValues {
    /// A no-op outside the shell (previews, isolated snapshot hosts).
    @Entry var openWelcome = OpenWelcomeAction(open: { _ in })
}
