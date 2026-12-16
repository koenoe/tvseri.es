import Foundation

extension String {
    /// A member's handle as the API's paths and the device's keys hold it:
    /// without "@" or spaces around it, lowercased.
    var handleKey: String {
        trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
    }
}
