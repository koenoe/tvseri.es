import Foundation

extension HomeMe {
    /// Continue watching's line about the viewer's streaming syncs, planned
    /// and worded by the server as the web's title row (`planSyncNote`,
    /// `syncNoteWords`): "Last night · 1 episode from BBC iPlayer", what is
    /// left to review, or a service that needs the viewer. The app joins the
    /// parts and writes the clock; it words nothing.
    public struct SyncNote: Decodable, Sendable, Equatable {
        public enum Tone: String, OpenEnum {
            /// White, the warning glyph: a service needs the viewer.
            case need
            case calm, unknown
        }

        public struct Part: Decodable, Sendable, Equatable {
            public enum Kind: String, OpenEnum {
                case text, strong, sep, clock, unknown
            }

            public var kind: Kind
            public var text: String
            /// Epoch ms of a `clock` part.
            public var at: Double?

            public init(kind: Kind, text: String, at: Double? = nil) {
                self.kind = kind
                self.text = text
                self.at = at
            }

            /// The part's words: a clock on the device's own clock ("05:12",
            /// 24-hour, as the web's `formatClock`).
            public func words(in zone: TimeZone) -> String {
                guard kind == .clock else { return text }
                guard let at else { return "" }
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = zone
                // Verbatim and POSIX: the web's fixed "05:12", never the
                // locale's own clock (12-hour, other digits).
                let clock = Date.VerbatimFormatStyle(
                    format: "\(hour: .twoDigits(clock: .twentyFourHour, hourCycle: .zeroBased)):\(minute: .twoDigits)",
                    locale: Locale(identifier: "en_US_POSIX"),
                    timeZone: zone,
                    calendar: calendar
                )
                return Date(timeIntervalSince1970: at / 1000).formatted(clock)
            }
        }

        /// Where a tap leads.
        public enum Destination: Equatable, Sendable {
            /// The viewer's own History, filtered by one source (nil: all).
            case history(from: ProfileWatchSource?)
            /// A service's card on Connected apps (a review, a service that
            /// needs the viewer)
            case connectedApp(service: String)
        }

        private struct History: Decodable {
            var from: ProfileWatchSource?
        }

        private struct ConnectedApp: Decodable {
            var service: String
        }

        public var tone: Tone
        /// Only the kinds this build draws: a later server's new kind is
        /// left out of the line, never the whole note.
        public var parts: [Part]
        public var destination: Destination

        public init(tone: Tone, parts: [Part], destination: Destination) {
            self.tone = tone
            self.parts = parts
            self.destination = destination
        }

        private enum CodingKeys: String, CodingKey {
            case connectedApp, history, parts, tone
        }

        public init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            tone = try c.decode(Tone.self, forKey: .tone)
            parts = try c.decode(Lossy<Part>.self, forKey: .parts).elements.filter { $0.kind != .unknown }
            if let app = try c.decodeIfPresent(ConnectedApp.self, forKey: .connectedApp) {
                destination = .connectedApp(service: app.service)
            } else {
                let history = try c.decodeIfPresent(History.self, forKey: .history)
                destination = .history(from: history?.from == .unknown ? nil : history?.from)
            }
        }

        /// The note as one line, the clock in `zone`.
        public func text(in zone: TimeZone) -> String {
            parts.map { $0.words(in: zone) }.joined()
        }
    }
}
