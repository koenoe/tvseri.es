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

    /// Under the list while one of the member's services can sync: `lead`,
    /// then `link` to Connected apps (the web's `SyncedNote`).
    public struct SyncNote: Codable, Sendable, Equatable {
        public var lead: String
        public var link: String

        public init(lead: String, link: String) {
            self.lead = lead
            self.link = link
        }
    }

    /// A row of a service that can sync, or TMDB's Plex (the web's
    /// `RowSync`), decided by the server: its line under the name, ↗ to its
    /// card or Connect to sync, and whether × shows. A service with none
    /// is a plain row with ×.
    public struct SyncRow: Codable, Sendable, Equatable {
        public struct Line: Codable, Sendable, Equatable {
            /// The receiving dot's colour
            public var brand: String
            /// Something for the member to fix: the warning red
            public var danger: Bool
            public var dot: ConnectionCard.Status.Dot
            /// Worded after `text` on the device's clock
            public var moment: Moment?
            public var tail: String
            public var text: String

            public init(brand: String, danger: Bool, dot: ConnectionCard.Status.Dot, moment: Moment?, tail: String, text: String) {
                self.brand = brand
                self.danger = danger
                self.dot = dot
                self.moment = moment
                self.tail = tail
                self.text = text
            }

            /// The words, the moment worded on this device's clock
            public func words(now: Date, timeZone: TimeZone = .current) -> String {
                text + (moment?.line(now: now, timeZone: timeZone) ?? "") + tail
            }
        }

        /// The Connected apps card ↗ and Connect to sync open
        public var card: String
        /// Connect to sync's words, while the service isn't linked
        public var connect: String?
        /// The row's service (`StreamingService.id`)
        public var id: Int
        public var line: Line?
        /// ↗'s name for VoiceOver, while linked
        public var manage: String?
        public var removable: Bool

        public init(card: String, connect: String?, id: Int, line: Line?, manage: String?, removable: Bool) {
            self.card = card
            self.connect = connect
            self.id = id
            self.line = line
            self.manage = manage
            self.removable = removable
        }
    }

    public var countries: [Country]
    public var providers: [StreamingService]
    public var region: Region
    public var selected: [StreamingService]
    public var syncNote: SyncNote
    /// Of every service listed here, the member's and the region's, so one
    /// just added has its row too
    public var syncRows: [SyncRow]

    public init(
        countries: [Country],
        providers: [StreamingService],
        region: Region,
        selected: [StreamingService],
        syncNote: SyncNote = SyncNote(lead: "", link: ""),
        syncRows: [SyncRow] = []
    ) {
        self.countries = countries
        self.providers = providers
        self.region = region
        self.selected = selected
        self.syncNote = syncNote
        self.syncRows = syncRows
    }

    /// A service's row that can sync; nil for a plain row
    public func syncRow(for service: StreamingService) -> SyncRow? {
        syncRows.first { $0.id == service.id }
    }

    /// The note shows while one of the member's services can sync
    /// (`connection`: the server's `pickedServiceOf`), Plex alone not.
    public var showsSyncNote: Bool {
        selected.contains { $0.connection != nil }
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
