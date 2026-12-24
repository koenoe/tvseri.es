import Core
import SwiftUI

/// What a screen asks of the shell around the tabs. The shell sets it once
/// over every tab, so no route between it and a button can drop it (10 Dec:
/// Edit profile on your own profile did nothing, as the Library's profile
/// route never passed the action down and its default was empty).
struct AskShell: Equatable {
    enum Request {
        /// Settings, at a section when one is given: Edit profile opens
        /// Profile and Watches on's + Streaming services, as the web's links go
        /// to /settings/profile and /settings/streaming-services.
        case settings(SettingsSection? = nil)
        /// Connected apps with a service's card open (Home's sync note).
        case connectedApp(String)
        /// The welcome's full-screen cover, at a part's step (Finish setting
        /// up's Continue, an empty state's button) or from its opening.
        case welcome(SetupPart? = nil)
        /// Search with a query written in it ("@" for Find people).
        case search(String)
        case library(LibraryDestination)
        /// The Library's History from one source (nil: all), as the sync
        /// note's link (the web's `/u/<you>/history?from=bbc-sync`).
        case history(ProfileWatchSource?)
    }

    /// Who answers (the shell's presenter): two values from one owner are equal,
    /// so a body that sets them again never invalidates readers.
    var owner: ObjectIdentifier?
    let answer: @MainActor (Request) -> Void

    @MainActor func callAsFunction(_ request: Request) {
        answer(request)
    }

    static func == (lhs: AskShell, rhs: AskShell) -> Bool {
        lhs.owner == rhs.owner
    }
}

extension EnvironmentValues {
    /// A no-op outside the shell (previews, isolated snapshot hosts).
    @Entry var askShell = AskShell { _ in }
}
