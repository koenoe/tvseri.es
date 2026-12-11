import SwiftUI

/// The pill's two lines, as Slack's: the handle (`tileTitle`, semibold) over
/// its line (`caption`, white/60), leading and stacked, both starting at the
/// pill's leading padding, hugging their words up to a maximum and
/// truncating at the tail. The card (`LibraryIdentityCard`) draws the same
/// lines in its header, at the same place, so they never move as the pill
/// grows into it.
struct LibraryIdentityPillLabel: View {
    let handle: String
    /// Nil while it's to come: a ghost line, still once the profile failed.
    let subtitle: String?
    var pulses = true

    /// The pill hugs its text up to this; long handles and lines truncate.
    @ScaledMetric(relativeTo: .caption) private var maxTextWidth: CGFloat = 184
    /// Never narrower than the line's ghost, so a short handle's pill
    /// doesn't shrink under it.
    @ScaledMetric(relativeTo: .caption) private var minTextWidth: CGFloat = 132

    /// The menu button's glass circle: the pill matches it, so showing or
    /// hiding it never changes the bar.
    static let height: CGFloat = 44
    /// Slack's comfortable leading inset (about 16–18).
    static let leadingPadding: CGFloat = 18

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: handle)
                .kitFont(.tileTitle, lineHeight: 18)
                .foregroundStyle(.white)
                .recordsSnapshotFrame("identity-pill-title")
            line
        }
        .lineLimit(1)
        .truncationMode(.tail)
        .frame(minWidth: minTextWidth, maxWidth: maxTextWidth, alignment: .leading)
        .fixedSize(horizontal: true, vertical: false)
        .padding(.leading, Self.leadingPadding)
        .padding(.trailing, Spacing.s16)
        .frame(height: Self.height)
    }

    @ViewBuilder
    private var line: some View {
        if let subtitle {
            Text(subtitle)
                .kitFont(.caption, lineHeight: 16)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .recordsSnapshotFrame("identity-pill-line")
        } else {
            GhostLine(.caption, lineHeight: 16, width: .points(132))
                .ghostPulse(pulses)
                .recordsSnapshotFrame("identity-pill-ghost")
        }
    }
}
