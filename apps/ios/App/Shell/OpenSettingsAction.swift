import Core
import SwiftUI

/// Opens Settings, at a section when one is given: Edit profile opens
/// Profile and Watches on's + opens Streaming services, as the web's links go
/// to /settings/profile and /settings/streaming-services. The shell sets it
/// once over every tab, so no route between it and a button can drop it
/// (10 Dec: Edit profile on your own profile did nothing, as the Library's
/// profile route never passed the action down and its default was empty).
struct OpenSettingsAction {
    let open: @MainActor (SettingsSection?) -> Void

    @MainActor func callAsFunction(_ section: SettingsSection? = nil) {
        open(section)
    }
}

extension EnvironmentValues {
    /// A no-op outside the shell (previews, isolated snapshot hosts).
    @Entry var openSettings = OpenSettingsAction { _ in }
}
