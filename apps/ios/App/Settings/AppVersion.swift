import Foundation

/// The version the App Store shows and the build the server's 426 gate reads.
enum AppVersion {
    static var marketing: String { info("CFBundleShortVersionString") }
    static var build: String { info("CFBundleVersion") }

    private static func info(_ key: String) -> String {
        Bundle.main.object(forInfoDictionaryKey: key) as? String ?? ""
    }
}
