import Core
import SwiftUI

/// The open card's Sync row (the web's `ServiceSyncRow`): its title, the
/// server's line (a lead, then counts that roll as a run counts on), and
/// Sync now where the member may. While a run waits or runs the button
/// shows it as pending: one press is enough. VoiceOver hears the line as
/// one sentence, and a run's result once it lands.
struct ConnectionSyncRow: View {
    let row: ConnectionCard.SyncRow
    let now: Date
    let syncNow: String?
    let pending: Bool
    let onSyncNow: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        HStack(alignment: .center, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: row.title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white)
                line
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityHidden(true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: row.title))
            .accessibilityValue(Text(verbatim: spoken))
            if let syncNow {
                Button(action: onSyncNow) {
                    HStack(spacing: ConnectionButton.Kind.md.gap) {
                        if busy {
                            ProgressView().controlSize(.small)
                        } else {
                            GlyphIcon(glyph: .refresh18, size: ConnectionButton.Kind.md.iconSize, textStyle: .subheadline, weight: .medium)
                        }
                        Text(verbatim: syncNow)
                    }
                }
                .buttonStyle(ConnectionButton.style(.md))
                .disabled(busy)
                // A first sync still to start is why the card opened on
                // its own: its one flash goes round Sync now
                .needsYouFlashTarget()
            }
        }
        .onChange(of: row.running == nil) { _, ended in
            // A run's result, said once as it lands (the web's status region)
            if ended { AccessibilityNotification.Announcement(row.spoken).post() }
        }
    }

    private var busy: Bool { pending || row.running != nil }

    private var spoken: String {
        [row.last?.line(now: now), row.spoken].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ". ")
    }

    /// "Last sync {at}" once one ran, the lead on its own lines, then the counts ("12 new episodes · 3
    /// already watched"), wrapping between counts, each number rolling
    private var line: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            if let last = row.last?.line(now: now) {
                Text(verbatim: last)
            }
            if let lead = row.lead, !lead.isEmpty {
                Text(verbatim: lead)
            }
            if !row.counts.isEmpty {
                FlowLayout(spacing: 0, lineSpacing: Spacing.s2) {
                    ForEach(Array(row.counts.enumerated()), id: \.element.key) { index, count in
                        // The separator trails its count, so a wrapped
                        // line never starts with one
                        HStack(spacing: 0) {
                            if let number = count.count {
                                Text(verbatim: SyncScope.grouped(number))
                                    .monospacedDigit()
                                    .contentTransition(reduceMotion ? .identity : .numericText(value: Double(number)))
                                Text(verbatim: " ")
                            }
                            Text(verbatim: count.words)
                            if index < row.counts.count - 1 {
                                Text(verbatim: " · ")
                            }
                        }
                    }
                }
            }
        }
        .animation(reduceMotion ? nil : .snappy(duration: 0.3), value: row.counts)
    }
}
