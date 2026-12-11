import Core
import Foundation

/// Home as it stands on a day (`Home.onDay`), worked out again only when
/// the answer or the day changes. Home's body runs far more often than
/// either, and each run would copy every section and read every premiere's
/// date. Held in the screen's state as a cache, never observed.
@MainActor
final class HomeDayMemo {
    private var last: (home: Home, today: Date, onDay: Home)?

    func onDay(_ home: Home, today: Date) -> Home {
        // The same answer shares its arrays' storage, so this is cheap.
        if let last, last.today == today, last.home == home { return last.onDay }
        let onDay = home.onDay(today)
        last = (home, today, onDay)
        return onDay
    }
}
