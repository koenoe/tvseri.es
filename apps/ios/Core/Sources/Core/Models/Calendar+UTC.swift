import Foundation

extension Calendar {
    /// Gregorian on UTC: the server's days, months and years, whatever the
    /// phone's own zone.
    public static let utcGregorian: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        return calendar
    }()
}
