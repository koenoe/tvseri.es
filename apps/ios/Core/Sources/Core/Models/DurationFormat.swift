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
}
