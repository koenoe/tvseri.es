/// `GET /api/app/me/counts`: Your data's numbers. Each is nil on its own
/// when its read failed, so one failure leaves the rest standing.
public struct SettingsCounts: Decodable, Sendable, Equatable {
    public var episodes: Int?
    public var series: Int?
    public var hours: Int?
    /// Only a year: the web's Your data shows no month either.
    public var firstMarkYear: Int?

    public init(episodes: Int?, series: Int?, hours: Int?, firstMarkYear: Int?) {
        self.episodes = episodes
        self.series = series
        self.hours = hours
        self.firstMarkYear = firstMarkYear
    }
}

extension Screen where Value == SettingsCounts {
    public static let settingsCounts = Screen(key: "settings-counts", path: "/api/app/me/counts")
}
