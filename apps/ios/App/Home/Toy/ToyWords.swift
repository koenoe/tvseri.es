import Foundation

/// The app's own words on the toys (the web's components' constants): the
/// server sends the day's words (labels, lines, titles, chips), these are
/// the controls'. Their keys join the string catalog with the toys.
enum ToyWords {
    static let anotherPair = LocalizedStringResource("toyAnotherPair", defaultValue: "Another pair", comment: "Versus: shows the next pair (the web's ANOTHER_PAIR_LABEL).")
    static let anotherPath = LocalizedStringResource("toyAnotherPath", defaultValue: "Another path", comment: "Connected by: shows the next path (the web's ANOTHER_PATH_LABEL).")
    static let channelUp = LocalizedStringResource("toyChannelUp", defaultValue: "Channel up", comment: "What's on: the previous channel, for VoiceOver.")
    static let channelDown = LocalizedStringResource("toyChannelDown", defaultValue: "Channel down", comment: "What's on: the next channel, for VoiceOver.")
    static let channels = LocalizedStringResource("toyChannels", defaultValue: "Channels", comment: "What's on: the channel list, for VoiceOver.")
    static let map = LocalizedStringResource("toyMap", defaultValue: "Map of where series are set", comment: "Where are they set: the map, for VoiceOver.")

    /// "Open The Wire" (the web's primary action on a toy).
    static func open(_ title: String) -> LocalizedStringResource {
        LocalizedStringResource("toyOpen", defaultValue: "Open \(title)", comment: "Opens the series. The argument is its title.")
    }

    /// "CH 01" on What's on's screen.
    static func channel(_ number: String) -> LocalizedStringResource {
        LocalizedStringResource("toyChannelNumber", defaultValue: "CH \(number)", comment: "What's on: the channel number on the screen.")
    }

    /// "Previous series set in Baltimore".
    static func previousSet(in place: String) -> LocalizedStringResource {
        LocalizedStringResource("toyPreviousSet", defaultValue: "Previous series set in \(place)", comment: "Where are they set: the previous series of a place, for VoiceOver.")
    }

    /// "Next series set in Baltimore".
    static func nextSet(in place: String) -> LocalizedStringResource {
        LocalizedStringResource("toyNextSet", defaultValue: "Next series set in \(place)", comment: "Where are they set: the next series of a place, for VoiceOver.")
    }

    /// "The Wire, set in Baltimore".
    static func setIn(_ title: String, place: String) -> LocalizedStringResource {
        LocalizedStringResource("toySetIn", defaultValue: "\(title), set in \(place)", comment: "Where are they set: the series tile, for VoiceOver.")
    }
}
