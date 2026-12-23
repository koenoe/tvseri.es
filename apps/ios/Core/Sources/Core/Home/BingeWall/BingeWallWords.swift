import Foundation

/// What to binge's words that follow the viewer's day and place, so no
/// answer carries them (the web's `bingeWall/words.ts`, held to it by
/// `contract/rules/binge-wall/names.json` and `southern.json`).
extension Home.BingeWall.Key {
    /// Countries with their seasons the other way round: those south of the
    /// equator where the year has seasons to speak of.
    static let southern: Set<String> = [
        "AO", "AR", "AU", "BO", "BR", "BW", "CL", "FJ", "FK", "LS", "MG", "MU", "MW", "MZ",
        "NA", "NC", "NZ", "PE", "PY", "RE", "SZ", "TO", "UY", "VU", "WS", "ZA", "ZM", "ZW",
    ]

    /// By quarter from December, the northern half's.
    private static let seasons = ["winter", "spring", "summer", "autumn"]

    /// Whole months, as people say it: December is winter from its first
    /// day. A country that isn't known reads as the northern half.
    private static func season(country: String?, day: String) -> String {
        let month = Int(day.dropFirst(5).prefix(2)) ?? 1
        let shift = country.map(southern.contains) == true ? 2 : 0
        return seasons[(month % 12 / 3 + shift) % seasons.count]
    }

    /// "Tonight", "This weekend", "This month", "This winter"; `day`:
    /// `YYYY-MM-DD`, the viewer's today.
    public func name(country: String?, day: String) -> String {
        switch self {
        case .tonight, .unknown: "Tonight"
        case .weekend: "This weekend"
        case .month: "This month"
        case .season: "This \(Self.season(country: country, day: day))"
        }
    }

    /// Where the names don't fit side by side: "Weekend", "Winter".
    public func shortName(country: String?, day: String) -> String {
        let name = name(country: country, day: day)
        guard name.hasPrefix("This ") else { return name }
        return String(name.dropFirst(5)).capitalized
    }

    /// "What to binge this weekend".
    public func heading(country: String?, day: String) -> String {
        "What to binge \(name(country: country, day: day).lowercased())"
    }
}
