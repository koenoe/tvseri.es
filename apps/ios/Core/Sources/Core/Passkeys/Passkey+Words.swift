import Foundation

extension Passkey {
    /// "Added Nov 3 · Last used yesterday" (the web's `PasskeyDates`): its
    /// relative days (`RelativeDate.when`) in the viewer's own zone, after
    /// the answer's words. An instant this build can't read is left out.
    public func line(
        now: Date,
        words: PasskeyWords.Dates = .fallback,
        timeZone: TimeZone = .current
    ) -> String {
        var parts: [String] = []
        if let added = RelativeDate.instant(createdAt) {
            parts.append("\(words.added) \(RelativeDate.when(added, now: now, capital: false, timeZone: timeZone))")
        }
        if let lastUsedAt {
            if let used = RelativeDate.instant(lastUsedAt) {
                parts.append("\(words.lastUsed) \(RelativeDate.when(used, now: now, capital: false, timeZone: timeZone))")
            }
        } else if !parts.isEmpty {
            parts.append(words.unused)
        }
        return parts.joined(separator: " · ")
    }
}
