import Foundation

extension Passkey {
    /// "Added Nov 3 · Last used yesterday" (the web's `PasskeyDates`): its
    /// relative days (`RelativeDate.when`) in the viewer's own zone. An
    /// instant this build can't read is left out.
    public func line(now: Date, timeZone: TimeZone = .current) -> String {
        var parts: [String] = []
        if let added = RelativeDate.instant(createdAt) {
            parts.append("Added \(RelativeDate.when(added, now: now, capital: false, timeZone: timeZone))")
        }
        if let lastUsedAt {
            if let used = RelativeDate.instant(lastUsedAt) {
                parts.append("Last used \(RelativeDate.when(used, now: now, capital: false, timeZone: timeZone))")
            }
        } else if !parts.isEmpty {
            parts.append("Not used yet")
        }
        return parts.joined(separator: " · ")
    }
}
