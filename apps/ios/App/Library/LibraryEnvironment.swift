import SwiftUI

extension EnvironmentValues {
    /// Settings, from any Library page's ⋯ menu.
    @Entry var openLibrarySettings: () -> Void = {}
}
