import Core
import SwiftUI

/// A kind of message on its own card: its name and the next one the member
/// would get, a picture of it, and a check while it's on. Off, the picture
/// loses its colour and its light, and the check goes.
struct NotificationRow: View {
    let row: NotificationsPage.Row
    let on: Bool
    let now: Date

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        content
            .settingsCard()
            .clipShape(.rect(cornerRadius: 16))
            .contentShape(.rect(cornerRadius: 16))
    }

    @ViewBuilder
    private var content: some View {
        if typeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                HStack(spacing: 0) {
                    picture
                    Spacer(minLength: Spacing.s16)
                    check
                }
                words
            }
            .padding(Spacing.cardPad)
        } else {
            HStack(spacing: 0) {
                words
                    // Over the last of the picture's light
                    .zIndex(1)
                picture
                    .padding(.leading, Spacing.s12)
                check
                    .padding(.leading, Spacing.s16)
            }
            // The picture's height, with or without one: a message of two lines
            // fits beside it
            .frame(minHeight: NotificationPicture.box.height)
            .padding(.horizontal, Spacing.cardPad)
            .padding(.vertical, Spacing.s8)
        }
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            Text(verbatim: row.title)
                .kitFont(.bodySm, weight: .medium, size: 15, lineHeight: 22)
                .foregroundStyle(.white.opacity(on ? 1 : 0.6))
            next
                .foregroundStyle(.white.opacity(on ? 0.8 : 0.5))
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// Its next message, the day at its end never broken over two lines. A
    /// name can't wrap: one too long for the line is cut, its day under it.
    @ViewBuilder
    private var next: some View {
        if let (name, day) = row.parts(now: now) {
            let day = day.replacing(" ", with: "\u{00A0}")
            if row.id == .followers {
                ViewThatFits(in: .horizontal) {
                    line(name + day)
                    VStack(alignment: .leading, spacing: 0) {
                        line(name)
                            .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                        line(day)
                    }
                }
            } else {
                line(name + day)
            }
        } else {
            line(row.line(now: now))
        }
    }

    private func line(_ words: String) -> some View {
        Text(verbatim: words).kitFont(.meta)
    }

    @ViewBuilder
    private var picture: some View {
        if redaction.isGhost {
            NotificationPictureGhost(kind: row.id)
        } else if let picture = row.picture {
            NotificationPicture(picture: picture, countdown: row.countdown(now: now), on: on)
        }
    }

    /// Not in the ghost: a blank square there reads as a box to tick
    private var check: some View {
        GlyphIcon(glyph: .check16)
            .foregroundStyle(.white)
            .opacity(on && !redaction.isGhost ? 1 : 0)
            .accessibilityHidden(true)
    }
}
