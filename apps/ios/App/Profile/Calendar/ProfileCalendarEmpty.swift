import Core
import SwiftUI

/// The Calendar with nothing coming up: what lands here, and a way to the
/// library (the Profile shell's Calendar and the Library's).
struct ProfileCalendarEmpty: View {
    let isOwner: Bool
    let username: String
    var onOpenLibrary: (() -> Void)?

    @Environment(\.pose) private var pose

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let who = isOwner
            ? "a series you watch, save or finish"
            : "a series \(username) watches, saves or finishes"
        let buttonTitle = isOwner ? "Your library" : "@\(username)’s library"

        VStack(alignment: .leading, spacing: Spacing.s12) {
            ZStack {
                RoundedRectangle(cornerRadius: 12)
                    .fill(.white.opacity(0.06))
                GlyphIcon(glyph: .calendar22, size: 18)
                    .foregroundStyle(.white.opacity(0.75))
            }
            .frame(width: 40, height: 40)

            Text("Nothing coming up yet")
                .kitFont(.title3)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)

            Text("When \(who) gets a new episode or season, its date shows on this calendar. Renewed series without a date wait under it.")
                // `CalendarEmpty`: body-sm on a 22 line.
                .kitFont(.bodySm, lineHeight: 22)
                .foregroundStyle(.white.opacity(0.72))

            if let onOpenLibrary {
                Button {
                    onOpenLibrary()
                } label: {
                    HStack(spacing: Spacing.s6) {
                        Text(buttonTitle)
                        GlyphIcon(glyph: .chevronRight16, size: 13)
                    }
                }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(pose == .closed ? Spacing.s20 : Spacing.s24 + Spacing.s4)
        .background(.black.opacity(0.22), in: shape)
    }
}
