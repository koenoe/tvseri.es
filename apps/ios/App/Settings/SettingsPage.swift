import Foundation

/// The pages Settings pushes.
enum SettingsPage: Hashable {
    case yourData, acknowledgements

    /// The privacy policy, on the web (its footer's Privacy link).
    static let privacyURL = URL(string: "https://www.tvseri.es/privacy")!
}
