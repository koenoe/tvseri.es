import Foundation

/// Lightweight pre-paint layout hint persisted in `UserDefaults` (matching web's
/// `data-home-slot` / `data-home-week` cookies) so Home and Series Hero reserve
/// the exact personal slot heights on frame 0 before `/api/app/home/me` returns.
public struct HomeSlotHint: Codable, Equatable, Sendable {
    public enum TopSlot: String, Codable, Sendable {
        case none
        case continueWatching
    }

    public var topSlot: TopSlot
    /// The last answer had Finish setting up: the row's ghost above the
    /// slot, and the This week empty state's ghost when nothing is coming up.
    public var hasSetup: Bool
    /// The next open setup part when `hasSetup` is true, so the placeholder
    /// mirrors that exact step's preview stage on frame 0.
    public var setupNext: SetupPart?
    /// Continue watching's series, up to 4 (the card and the widest lane's
    /// three rows), so its ghost draws the lane the answer will.
    public var continueCount: Int
    /// The last answer had a sync note (the web's `data-home-sync`): the
    /// title row's ghost holds its place open wide.
    public var hasSyncNote: Bool
    /// This week's tickets, up to 4 (4 and more): three or more, or none.
    public var thisWeekCount: Int
    /// This week's heading from the last answer that had one, for the ghost
    /// and a failed read's card before an answer: the app has no words of
    /// its own for it. Nil before any.
    public var thisWeekHead: HomeMe.ThisWeekHead?
    public var hasBecauseYouWatched: Bool
    public var hasMoreGenre: Bool
    /// `/home/me` has answered this member at least once (the web's
    /// `data-show-prompt="unknown"` until then); never from a failed read.
    public var hasLibrary: Bool
    /// Series IDs where the signed-in member already answered or has `askFirstTracking == false`.
    public var promptAnsweredIds: Set<Int>
    /// Series IDs where the Seen-before prompt is already satisfied (`watched ∪ inProgress ∪ started ∪ promptAnswered`).
    public var promptSuppressedIds: Set<Int>

    public static let defaultsKey = "tvseries.homeSlotHint.v1"

    public init(
        topSlot: TopSlot = .none,
        hasSetup: Bool = false,
        setupNext: SetupPart? = nil,
        continueCount: Int = 0,
        hasSyncNote: Bool = false,
        thisWeekCount: Int = 0,
        thisWeekHead: HomeMe.ThisWeekHead? = nil,
        hasBecauseYouWatched: Bool = false,
        hasMoreGenre: Bool = false,
        hasLibrary: Bool = false,
        promptAnsweredIds: Set<Int> = [],
        promptSuppressedIds: Set<Int> = []
    ) {
        self.topSlot = topSlot
        self.hasSetup = hasSetup
        self.setupNext = setupNext
        self.continueCount = continueCount
        self.hasSyncNote = hasSyncNote
        self.thisWeekCount = thisWeekCount
        self.thisWeekHead = thisWeekHead
        self.hasBecauseYouWatched = hasBecauseYouWatched
        self.hasMoreGenre = hasMoreGenre
        self.hasLibrary = hasLibrary
        self.promptAnsweredIds = promptAnsweredIds
        self.promptSuppressedIds = promptSuppressedIds
    }

    public static func load(from defaults: UserDefaults = .standard) -> HomeSlotHint {
        guard let data = defaults.data(forKey: defaultsKey),
              let decoded = try? JSONDecoder().decode(HomeSlotHint.self, from: data) else {
            return HomeSlotHint()
        }
        return decoded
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
