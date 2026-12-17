import Core
import SwiftUI

/// Before the first sync: the newest entry the link read (the web's
/// `LatestEntry`), "The Bear — System" beside "Watched today at 21:14"
struct ConnectionLatestRow: View {
    let latest: ConnectionDetail.Latest
    let now: Date

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Spacing.s16) {
            Text("\(Text(verbatim: latest.title).bold())\(latest.episodeTitle.map { " \u{2014} \($0)" } ?? "")")
                .kitFont(.bodySm)
                .foregroundStyle(.white)
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
            Text(verbatim: latest.at.line(now: now))
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
                .lineLimit(1)
                .fixedSize()
        }
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12)
        .background(.black.opacity(0.28), in: .rect(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }
}

/// The titles this service's syncs won't match again (the web's
/// `ServiceNotThisShow`), each with Forget: the row leaves at once and
/// comes back if the server refused. Kept across a Disconnect.
struct ConnectionNotThisShow: View {
    let list: ConnectionDetail.NotThisShow
    let now: Date
    let onForget: (ConnectionDetail.NotThisShow.Item) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                HStack(spacing: Spacing.s8) {
                    Text(verbatim: list.title)
                        .kitFont(.bodySm, weight: .semibold)
                    BadgePill(text: "\(list.items.count)", variant: .count)
                        .contentTransition(.numericText())
                }
                .foregroundStyle(.white)
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
                Text(verbatim: list.lede)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: false, vertical: true)
            }
            VStack(spacing: 0) {
                ForEach(list.items) { item in
                    row(item)
                        .transition(.opacity.combined(with: .move(edge: .top)))
                }
            }
            .clipped()
        }
        .animation(.snappy(duration: 0.24), value: list.items)
    }

    private func row(_ item: ConnectionDetail.NotThisShow.Item) -> some View {
        HStack(spacing: Spacing.s16) {
            Text(verbatim: item.line)
                .kitFont(.bodySm)
                .foregroundStyle(.white)
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
            Text(verbatim: item.at.line(now: now))
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize()
            Button { onForget(item) } label: { Text(verbatim: list.words.forget) }
                .buttonStyle(BorderedCapsule(size: .xs, leadingIcon: false))
                .accessibilityLabel(Text(verbatim: item.forgetLabel))
        }
        .padding(.vertical, 10)
        .overlay(alignment: .top) { Color.white.opacity(0.07).frame(height: 1) }
    }
}
