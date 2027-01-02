import Foundation

extension String {
    /// A member's handle as the API's paths and the device's keys hold it:
    /// without "@" or spaces around it, lowercased.
    var handleKey: String {
        trimmingCharacters(in: CharacterSet(charactersIn: "@ ")).lowercased()
    }

    /// Whether it can be a member's handle: 3–30 lowercase letters and
    /// digits with single hyphens between them (the web's
    /// `MemberHandleSchema`)
    var isHandle: Bool {
        (3...30).contains(count) && wholeMatch(of: /^[a-z0-9]+(-[a-z0-9]+)*$/) != nil
    }
}
