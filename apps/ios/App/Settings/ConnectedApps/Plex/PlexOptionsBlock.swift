import Core
import SwiftUI

/// Pause scrobbling on Plex's page: shown at the tap, the answer after
struct PlexPauseRow: View {
    let title: String
    let line: String
    let paused: Bool
    let onPause: @MainActor (Bool) -> Void

    var body: some View {
        Toggle(isOn: Binding(get: { paused }, set: onPause)) {
            PassPageRow(title: title, line: line)
        }
        .tint(.green)
    }
}

/// Whose plays count (the web's `PlexOptions`). "Only \u{2026}" needs an account
/// a play has named: until then it is off, and the line says why.
struct PlexWhoRow: View {
    let who: PlexCard.Options.Who
    let onlyMe: Bool
    let onOnlyMe: (Bool) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            PassPageRow(title: who.title, line: who.line(onlyMe ? .me : .all))
            // The API refuses an account no play named: until one has, the
            // switch rests on Everyone and can't be pressed
            SegmentedSwitch(
                items: [.init(id: "all", label: who.all), .init(id: "me", label: who.me.label)],
                selection: onlyMe ? "me" : "all",
                label: who.title,
                look: .inset(width: nil)
            ) { id in
                onOnlyMe(id == "me")
            }
            .disabled(who.me.accountId == nil)
            .padding(.bottom, Spacing.s16)
        }
    }
}
