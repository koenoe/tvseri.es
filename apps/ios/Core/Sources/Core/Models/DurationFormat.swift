/// Human-readable runtime formatting matching `@tvseri.es/utils` `formatDuration`
/// (`"3h 36m"`, `"2h"`, `"51m"`).
public enum DurationFormat {
    public static func minutes(_ totalMinutes: Int) -> String {
        let clamped = max(0, totalMinutes)
        let hours = clamped / 60
        let mins = clamped % 60
        if hours > 0 && mins > 0 { return "\(hours)h \(mins)m" }
        if hours > 0 { return "\(hours)h" }
        return "\(mins)m"
    }

    /// The minutes in a span `minutes(_:)` wrote (`"3h 36m"`, `"2h"`,
    /// `"51m"`); nil for anything else, `""` included.
    public static func parseMinutes(_ text: String) -> Int? {
        let parts = text.split(separator: " ")
        guard !parts.isEmpty, parts.count <= 2 else { return nil }
        var total = 0
        for part in parts {
            guard let unit = part.last, let value = Int(part.dropLast()), value >= 0 else { return nil }
            switch unit {
            case "h": total += value * 60
            case "m": total += value
            default: return nil
            }
        }
        return total
    }
}
