import Foundation

/// The toys' control words as the web writes them, for an answer from
/// before the server sent them with each toy (`another`, `open`, `up`,
/// `screen`, `map`, `links`…). The server's words win wherever they come;
/// copy changes ship from the server, not the App Store.
enum ToyWords {
    static let anotherPair = "Another pair"
    static let anotherPath = "Another path"
    static let channelUp = "Channel up"
    static let channelDown = "Channel down"
    static let channels = "Channels"
    static let map = "Map of where series are set"

    static func open(_ title: String) -> String { "Open \(title)" }
    static func channel(_ number: String) -> String { "CH \(number)" }
    static func previousSet(in place: String) -> String { "Previous series set in \(place)" }
    static func nextSet(in place: String) -> String { "Next series set in \(place)" }
    static func setIn(_ title: String, place: String) -> String { "\(title), set in \(place)" }
}
