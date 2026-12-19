import Core
import SwiftUI

/// An opened pass's Sync block: what the last run brought (a lead, then
/// counts that roll as a run counts on) and how far back it reads. When it
/// last ran is the pass's own line, Sync now the bar's. VoiceOver hears it
/// as one sentence, and a run's result once it lands.
struct ConnectionSyncRow: View {
    let row: ConnectionCard.SyncRow
    /// Where it syncs instead, for a service this app can't sync (Disney+)
    var note: String?

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// A run has been under way: its counts roll. Text that could roll is
    /// drawn another way, dear as the page opens
    @State private var rolls = false

    var body: some View {
        let brought = !row.counts.isEmpty || !(row.lead ?? "").isEmpty
        let title = brought ? row.title : row.since?.title ?? row.title
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(verbatim: title)
                .kitFont(.bodySm, weight: .semibold, size: 15, lineHeight: 22)
                .foregroundStyle(.white)
            line
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.8))
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: title))
        .accessibilityValue(Text(verbatim: [row.spoken, row.since?.written, note].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " ")))
        .onChange(of: row.running == nil, initial: true) { was, ended in
            if !ended { rolls = true }
            guard was != ended else { return }
            // A run's result, said once as it lands (the web's status region)
            if ended { AccessibilityNotification.Announcement(row.spoken).post() }
        }
    }

    /// "12 new episodes · 3 already watched", wrapping between counts, each
    /// number rolling; then "From August 15, 2026 to today."
    private var line: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let lead = row.lead, !lead.isEmpty {
                Text(verbatim: lead)
            }
            if !row.counts.isEmpty {
                FlowLayout(spacing: 0, lineSpacing: 0) {
                    ForEach(Array(row.counts.enumerated()), id: \.element.key) { index, count in
                        // The separator trails its count, so a wrapped
                        // line never starts with one
                        HStack(spacing: 0) {
                            if let number = count.count {
                                Text(verbatim: SyncScope.grouped(number))
                                    .monospacedDigit()
                                    .contentTransition(reduceMotion || !rolls ? .identity : .numericText(value: Double(number)))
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
            if let since = row.since {
                Text(verbatim: since.written)
            }
            if let note {
                Text(verbatim: note).padding(.top, Spacing.s4)
            }
        }
        .animation(reduceMotion ? nil : .snappy(duration: 0.3), value: row.counts)
    }
}
