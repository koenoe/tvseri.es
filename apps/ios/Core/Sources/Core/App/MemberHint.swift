import Foundation

/// The last-known shape of something a page draws before its answer, kept on
/// the device for one signed-in member (the web's `hintStorage`). Cosmetic
/// only: what the page reads decides what is shown, and corrects the hint.
/// Cleared as the session ends (`AppModel.signedOut()`).
public protocol MemberHint: Codable, Equatable, Sendable {
    static var version: Int { get }
    static var defaultsKey: String { get }

    var v: Int { get }
    /// The signed-in member's id; another member's hint is never read.
    var u: String { get }

    init(member: String)
}

extension MemberHint {
    /// The stored hint for `member`, or nil (none, another member's, an
    /// older version, unreadable).
    public static func load(member: String, from defaults: UserDefaults = .standard) -> Self? {
        guard let data = defaults.data(forKey: defaultsKey),
              let hint = try? JSONDecoder().decode(Self.self, from: data),
              hint.v == version, hint.u == member
        else { return nil }
        return hint
    }

    public func save(to defaults: UserDefaults = .standard) {
        if let data = try? JSONEncoder().encode(self) {
            defaults.set(data, forKey: Self.defaultsKey)
        }
    }

    public static func clear(from defaults: UserDefaults = .standard) {
        defaults.removeObject(forKey: defaultsKey)
    }
}
