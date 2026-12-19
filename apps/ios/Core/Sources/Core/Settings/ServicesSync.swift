import Foundation

/// `GET /api/app/me/watch-providers/sync`: Your services' rows that can
/// sync (the web's `RowSync`), decided by the server, apart from the
/// services answer so the welcome's step never waits on the member's
/// links: each row's line under the name, ↗ to its card or Connect to
/// sync, and whether × shows; and the note under the list. A service with
/// no row is a plain one with ×.
public struct ServicesSync: Decodable, Sendable, Equatable {
    /// Under the list while one of the member's services can sync: `lead`,
    /// then `link` to Connected apps (the web's `SyncedNote`).
    public struct Note: Decodable, Sendable, Equatable {
        public let lead: String
        public let link: String
    }

    public struct Row: Decodable, Sendable, Equatable {
        public struct Line: Decodable, Sendable, Equatable {
            /// The receiving dot's colour
            public let brand: String
            /// Something for the member to fix: the warning red
            public let danger: Bool
            public let dot: ConnectionCard.Status.Dot
            /// Worded after `text` on the device's clock
            public let moment: Moment?
            public let tail: String
            public let text: String

            /// The words, the moment worded on this device's clock
            public func words(now: Date, timeZone: TimeZone = .current) -> String {
                text + (moment?.line(now: now, timeZone: timeZone) ?? "") + tail
            }
        }

        /// The Connected apps card ↗ and Connect to sync open
        public let card: String
        /// Connect to sync's words, while the service isn't linked
        public let connect: String?
        /// The row's service (`StreamingService.id`)
        public let id: Int
        public let line: Line?
        /// ↗'s name for VoiceOver, while linked
        public let manage: String?
        public let removable: Bool
    }

    public let note: Note
    /// Of every service the services answer lists for the region, so one
    /// just added has its row too
    public let rows: [Row]

    /// A service's row; nil for a plain one
    public func row(for service: StreamingService) -> Row? {
        rows.first { $0.id == service.id }
    }
}

extension Screen where Value == ServicesSync {
    /// Read beside `settingsServices` for the same region, only by
    /// Streaming services
    public static func servicesSync(region: String = Locale.appRegion) -> Screen<ServicesSync> {
        let code = Locale.regionCode(region)
        return Screen(key: "settings-services-sync-\(code)", path: "/api/app/me/watch-providers/sync", query: ["region": code])
    }
}

extension SettingsServices {
    /// The note shows while one of the member's services can sync
    /// (`connection`: the server's `pickedServiceOf`), or Plex, known by
    /// its row.
    public func showsSyncNote(_ sync: ServicesSync?) -> Bool {
        selected.contains { $0.connection != nil || sync?.row(for: $0) != nil }
    }
}
