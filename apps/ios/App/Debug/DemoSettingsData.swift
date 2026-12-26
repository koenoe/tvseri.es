#if DEMO
import Core
import Foundation

/// Settings' answers for the demo member: Streaming services in the
/// United Kingdom, Your data's numbers, and the Profile writes, built from
/// what each request sends so a change and its Undo play through.
nonisolated enum DemoSettingsData {
    static let providers: [StreamingService] = [
        service(8, "Netflix", "https://image.tmdb.org/t/p/w92/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", "netflix"),
        service(38, "BBC iPlayer", "", "bbc"),
        service(350, "Apple TV", "https://image.tmdb.org/t/p/w92/6uhKBfmtzFqOcLousHwZuzcrScK.jpg", "appletv"),
        service(9, "Amazon Prime Video", "https://image.tmdb.org/t/p/w92/gMZdpavHmxFNnLpMHwVxfqeux2g.png", "prime"),
        service(337, "Disney Plus", "", "disney"),
        service(41, "ITVX", "", nil),
        service(103, "Channel 4", "", nil),
        service(39, "NOW", "", nil),
        service(29, "Sky Go", "", nil),
        service(582, "Paramount Plus", "https://image.tmdb.org/t/p/w92/pkx3klJlwW5JdtaulvDx6hDNtch.png", "paramount"),
        service(1899, "HBO Max", "", "hbomax"),
        service(584, "discovery+", "", nil),
        service(2, "Apple TV Store", "", nil),
        service(10, "Amazon Video", "", nil),
    ]

    static let countries: [SettingsServices.Country] = [
        ("AU", "Australia"), ("BE", "Belgium"), ("CA", "Canada"), ("DE", "Germany"), ("ES", "Spain"),
        ("FR", "France"), ("GB", "United Kingdom"), ("IE", "Ireland"), ("IT", "Italy"), ("NL", "Netherlands"),
        ("NZ", "New Zealand"), ("SE", "Sweden"), ("US", "United States of America"),
    ].map { SettingsServices.Country(code: $0.0, name: $0.1) }

    /// The member's services when the demo starts: Netflix, Apple TV, BBC iPlayer.
    static let selected = [8, 350, 38]

    static func services(region code: String = "GB", selected ids: [Int] = selected, chosen: Bool = false) -> Data {
        let name = countries.first { $0.code == code }?.name ?? code
        let inSentence = ["GB", "NL", "US"].contains(code) ? "the \(name)" : name
        let page = SettingsServices(
            countries: countries,
            providers: providers,
            region: .init(
                chosen: chosen,
                code: code,
                inSentence: inSentence,
                line: "\(chosen ? "Chosen by you" : "Detected from your location") · decides which services and release dates you see",
                name: name
            ),
            selected: ids.compactMap { id in providers.first { $0.id == id } }
        )
        return (try? JSONEncoder().encode(page)) ?? Data()
    }

    /// `GET /api/app/me/watch-providers/sync`: nothing connected yet, as
    /// the demo's Connected apps: Connect to sync on every service that can
    static func servicesSync() -> Data {
        let rows = providers.compactMap { service in
            service.connection.map {
                #"{"card":"\#($0)","connect":"Connect to sync","id":\#(service.id),"line":null,"manage":null,"removable":true}"#
            }
        }.joined(separator: ",")
        let note = #"{"lead":"Connected services stay in your list while they sync. To remove one, disconnect it in","link":"connected apps"}"#
        return Data(#"{"note":\#(note),"rows":[\#(rows)]}"#.utf8)
    }

    /// `PUT /api/app/me/watch-providers`: the list sent, kept as sent.
    static func saved(_ body: Data?) -> Data {
        struct Sent: Decodable { let providerIds: [Int] }
        let ids = body.flatMap { try? JSONDecoder().decode(Sent.self, from: $0) }?.providerIds ?? []
        let kept = ids.compactMap { id in providers.first { $0.id == id } }
        let icons = kept.map { #"{"logo":"\#($0.logo)","name":"\#($0.name)"}"# }.joined(separator: ",")
        let services = (try? JSONEncoder().encode(kept)).map { String(decoding: $0, as: UTF8.self) } ?? "[]"
        return Data(#"{"watchesOn":[\#(icons)],"watchesOnExtra":0,"services":\#(services)}"#.utf8)
    }

    /// `PUT /api/app/me/region`: the page for the region sent.
    static func region(_ body: Data?) -> Data {
        struct Sent: Decodable { let region: String }
        let code = body.flatMap { try? JSONDecoder().decode(Sent.self, from: $0) }?.region ?? "GB"
        return services(region: code, chosen: true)
    }

    /// `PUT /api/app/me`: the member with the name and username sent.
    static func profile(_ body: Data?) -> Data {
        struct Sent: Decodable { let name: String; let username: String }
        guard let sent = body.flatMap({ try? JSONDecoder().decode(Sent.self, from: $0) }) else {
            return Data(#"{"error":"InvalidRequest"}"#.utf8)
        }
        let me = Me(id: "01STUBALEX0000000000000000", username: sent.username, name: sent.name, email: "alex@example.com", region: "GB", createdAt: "2024-11-03T10:00:00.000Z", welcomeSeen: true)
        return (try? JSONEncoder().encode(me)) ?? Data()
    }

    /// `GET /api/app/me/username-check`: the web form's hints, for a few drafts.
    static func usernameCheck(_ url: URL) -> Data {
        let draft = url.queryItem("username") ?? ""
        let (canSave, message, tone) = switch draft {
        case "alex": (true, "Your profile is at tvseri.es/u/alex", "neutral")
        case "avery", "mara": (false, "tvseri.es/u/\(draft) is taken", "bad")
        case _ where draft.count < 3: (false, "At least 3 characters", "bad")
        default: (true, "tvseri.es/u/\(draft) is available · your old link stops working", "ok")
        }
        return Data(#"{"canSave":\#(canSave),"message":"\#(message)","tone":"\#(tone)"}"#.utf8)
    }

    /// Settings' Notifications, and what each write there answers.
    static let notifications = DemoContract.answer("notifications/member")
    static let notificationSaved = DemoContract.answer("notifications-saved/saved")

    static let counts = #"{"episodes":412,"firstMarkYear":2024,"hours":310,"series":23}"#

    private static func service(_ id: Int, _ name: String, _ logo: String, _ connection: String?) -> StreamingService {
        StreamingService(connection: connection, id: id, logo: logo, name: name)
    }
}
#endif
