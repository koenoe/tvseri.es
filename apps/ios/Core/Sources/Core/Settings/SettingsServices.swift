import Foundation

/// `GET /api/app/me/watch-providers` (and `PUT /api/app/me/region`'s
/// answer): the member's region and its line, their services in order,
/// the region's, and every country by name. Encodable so a write's answer
/// can be kept as the screen's (`AppModel.saveWatchProviders`).
public struct SettingsServices: Codable, Sendable, Equatable {
    public struct Country: Codable, Sendable, Hashable, Identifiable {
        public var id: String { code }
        public var code: String
        public var name: String

        public init(code: String, name: String) {
            self.code = code
            self.name = name
        }
    }

    public struct Region: Codable, Sendable, Equatable {
        /// The member chose it; false when it was detected (the welcome's
        /// "from your account" or "from your device's language").
        public var chosen: Bool
        public var code: String
        /// "the United Kingdom": the name as a sentence needs it.
        public var inSentence: String
        /// Why this region, and what it decides: the server words it.
        public var line: String
        public var name: String

        public init(chosen: Bool, code: String, inSentence: String, line: String, name: String) {
            self.chosen = chosen
            self.code = code
            self.inSentence = inSentence
            self.line = line
            self.name = name
        }
    }

    public var countries: [Country]
    public var providers: [StreamingService]
    public var region: Region
    public var selected: [StreamingService]

    public init(countries: [Country], providers: [StreamingService], region: Region, selected: [StreamingService]) {
        self.countries = countries
        self.providers = providers
        self.region = region
        self.selected = selected
    }
}

extension Screen where Value == SettingsServices {
    /// Settings' Streaming services (`GET /api/app/me/watch-providers`). Where
    /// the phone is names the region when no country is saved, and words the
    /// region line, so it keys the answer.
    public static func settingsServices(region: String = Locale.appRegion) -> Screen<SettingsServices> {
        let code = Locale.regionCode(region)
        return Screen(key: "settings-services-\(code)", path: "/api/app/me/watch-providers", query: ["region": code])
    }
}
