import Foundation

extension Locale {
    /// The region every region-dependent read asks for (watch providers, Home's
    /// personal rows, a series' availability): the device's, US when it has none.
    public static var appRegion: String {
        regionCode(current.region?.identifier ?? "")
    }

    /// A region as every read and snapshot key spells it: upper case, US when
    /// empty, so "gb" and "GB" share one answer.
    public static func regionCode(_ raw: String) -> String {
        raw.isEmpty ? "US" : raw.uppercased()
    }
}
