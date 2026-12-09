import Foundation

extension Locale {
    /// The region every region-dependent read asks for (watch providers, Home's
    /// personal rows, a series' availability): the device's, US when it has none.
    public static var appRegion: String {
        current.region?.identifier ?? "US"
    }
}
