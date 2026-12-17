import Core
import SwiftUI

/// "Latest {service} marks" on a pass's page (spec §1.3, closed `s11`): an
/// overline header, then each mark's series, its episode chip and when, on
/// hairlines, in a pass group. A service's and Plex's alike.
struct PassMarks: View {
    let activity: ConnectionDetail.Activity
    let now: Date

    var body: some View {
        let marks = Array(activity.marks.prefix(activity.latestCount))
        if !marks.isEmpty {
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: activity.words.latest.uppercased())
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.top, 10)
                    .padding(.bottom, 2)
                    .accessibilityAddTraits(.isHeader)
                VStack(spacing: 0) {
                    ForEach(Array(marks.enumerated()), id: \.element.id) { index, mark in
                        row(mark)
                            .overlay(alignment: .top) {
                                if index > 0 {
                                    Color.white.opacity(0.07).frame(height: 1).accessibilityHidden(true)
                                }
                            }
                    }
                }
            }
            .passGroup()
        }
    }

    private func row(_ mark: ConnectionDetail.Activity.Mark) -> some View {
        HStack(spacing: 10) { // the board's 10; no token between 8 and 12
            GlyphIcon(glyph: .eye16, size: 15)
                .foregroundStyle(.white.opacity(0.8))
                .frame(width: 16)
                .accessibilityHidden(true)
            Text(verbatim: mark.title)
                .kitFont(.bodySm)
                .foregroundStyle(.white)
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
            BadgePill(text: mark.code, variant: .code())
            Text(verbatim: mark.at.line(now: now))
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(1)
                .fixedSize()
                .padding(.leading, Spacing.s4)
        }
        .frame(minHeight: 44)
        .accessibilityElement(children: .combine)
    }
}
