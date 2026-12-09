import Artwork
import Core
import SwiftUI

/// Web `CameFromSheet` (`PickSheet` + `PickRows`): native `.sheet` listing watch
/// sources (`Everything` + synced apps / Plex / Marked here, never CSV import rows).
struct ProfileHistoryCameFromSheet: View {
    let cameFrom: ProfileHistory.CameFrom
    var onPick: (ProfileWatchSource?) -> Void
    var onClose: () -> Void

    var body: some View {
        let safeSources = cameFrom.sources.filter { $0.id != .csv }

        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s4) {
                    sourceRow(
                        title: "Everything",
                        count: cameFrom.totalCount,
                        logo: nil,
                        fallbackGlyph: .eye16,
                        selected: cameFrom.active == nil
                    ) {
                        onPick(nil)
                    }

                    ForEach(safeSources) { source in
                        sourceRow(
                            title: source.label,
                            count: source.count,
                            logo: source.logo,
                            fallbackGlyph: .eye16,
                            selected: cameFrom.active == source.id
                        ) {
                            onPick(source.id)
                        }
                    }

                    if let unknownLine = cameFrom.unknownLine, !unknownLine.isEmpty {
                        Text(unknownLine)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .padding(.horizontal, Spacing.s12)
                            .padding(.top, Spacing.s8)
                    }
                }
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Spacing.s12)
            }
            .scrollIndicators(.hidden)
            .background(Color(.groundDeep))
            .containerBackground(.clear, for: .navigation)
            .navigationTitle("Came from")
            .navigationBarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                SheetClose(action: onClose)
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }

    private func sourceRow(
        title: String,
        count: Int,
        logo: String?,
        fallbackGlyph: Glyph,
        selected: Bool,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                if let logo, !logo.isEmpty {
                    LogoMark(url: logo, slot: .icon) {
                        Color.white.opacity(0.1)
                    }
                    .frame(width: 16, height: 16)
                    .clipShape(.rect(cornerRadius: 4))
                } else {
                    GlyphIcon(glyph: fallbackGlyph, size: 16)
                        .foregroundStyle(selected ? Color.ink : .white.opacity(0.75))
                        .frame(width: 16)
                        .accessibilityHidden(true)
                }

                Text(title)
                    .kitFont(.body, weight: selected ? .semibold : .regular)
                    .foregroundStyle(selected ? Color.ink : .white)
                    .lineLimit(1)

                Spacer(minLength: 0)

                Text(count.formatted())
                    .kitFont(.bodySm)
                    .monospacedDigit()
                    .foregroundStyle(selected ? Color.ink.opacity(0.6) : .white.opacity(0.6))
            }
            .padding(.horizontal, Spacing.s12)
            .frame(minHeight: 44)
            .background(selected ? Color.white : .clear, in: .rect(cornerRadius: 8))
            .contentShape(.rect(cornerRadius: 8))
        }
        .buttonStyle(.plain)
    }
}
