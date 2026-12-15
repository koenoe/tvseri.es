import SwiftUI

/// The pill's two lines, as Slack's: the handle (`tileTitle`, semibold) over
/// its line (`caption`, white/60), leading and stacked, both starting at the
/// pill's leading padding, hugging their words up to a maximum and
/// truncating at the tail.
struct LibraryIdentityPillLabel: View {
    let handle: String
    /// Nil while it's to come: a ghost line, still once the profile failed.
    let subtitle: String?
    var pulses = true
    /// Cyan dot beside the owner's username while Finish setting up is open.
    var hasOpenSetup = false

    /// The pill hugs its text up to this; long handles and lines truncate.
    @ScaledMetric(relativeTo: .caption) private var maxTextWidth: CGFloat = 184
    /// Never narrower than the line's ghost, so a short handle's pill
    /// doesn't shrink under it.
    @ScaledMetric(relativeTo: .caption) private var minTextWidth: CGFloat = 132

    /// The menu button's glass circle: the pill matches it, so showing or
    /// hiding it never changes the bar.
    static let height: CGFloat = 44
    /// A roomy leading inset (owner, 11 Dec: more padding in the pill).
    static let leadingPadding: CGFloat = 22

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: Spacing.s6) {
                Text(verbatim: handle)
                    .kitFont(.tileTitle, lineHeight: 18)
                    .foregroundStyle(.white)
                    .recordsSnapshotFrame("identity-pill-title")
                if hasOpenSetup {
                    Circle()
                        .fill(Color.cyan)
                        .frame(width: 7, height: 7)
                        .accessibilityHidden(true)
                }
            }
            line
        }
        .lineLimit(1)
        .truncationMode(.tail)
        .frame(minWidth: minTextWidth, maxWidth: maxTextWidth, alignment: .leading)
        .fixedSize(horizontal: true, vertical: false)
        .padding(.leading, Self.leadingPadding)
        .padding(.trailing, Spacing.s24)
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
