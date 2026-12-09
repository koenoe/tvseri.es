import Core
import SwiftUI

/// Web `ShelfChips` (`ShelfLinks.tsx`): full-bleed horizontal shelf pill rail
/// (`h: 32`, `44 pt` hit target) across Closed, Held Tall, and Open Wide.
struct ProfileLibraryShelfChips: View {
    let counts: ProfileLibrary.Counts
    let activeShelf: ProfileLibrary.Shelf
    var onSelect: (ProfileLibrary.Shelf) -> Void

    var body: some View {
        ScrollView(.horizontal) {
            HStack(spacing: Spacing.s8) {
                ForEach(ProfileLibrary.Shelf.displayCases, id: \.self) { shelf in
                    let active = shelf == activeShelf
                    let count = counts.count(for: shelf)
                    let disabled = count == 0 && !active

                    Button {
                        onSelect(shelf)
                    } label: {
                        HStack(spacing: Spacing.s6) {
                            GlyphIcon(glyph: glyph(for: shelf), size: 13)
                                .foregroundStyle(active ? Color.ink.opacity(0.8) : .white.opacity(disabled ? 0.35 : 0.7))
                                .accessibilityHidden(true)

                            Text(shelf.label)
                                .kitFont(.meta, weight: .medium)
                                .foregroundStyle(active ? Color.ink : .white.opacity(disabled ? 0.35 : 0.8))
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)

                            if count > 0 {
                                Text(count.formatted())
                                    .kitFont(.meta, weight: .medium)
                                    .monospacedDigit()
                                    .foregroundStyle(active ? Color.ink.opacity(0.6) : .white.opacity(0.6))
                                    .fixedSize(horizontal: true, vertical: false)
                            }
                        }
                        .padding(.leading, 10)
                        .padding(.trailing, Spacing.s12)
                        .frame(height: 32)
                        .background(active ? Color.white : .white.opacity(0.06), in: .capsule)
                        .frame(minHeight: 44)
                        .contentShape(.capsule)
                        .padding(.vertical, -Spacing.s6)
                    }
                    .buttonStyle(.plain)
                    .disabled(disabled)
                }
            }
            .padding(.vertical, Spacing.s6)
            .padding(.horizontal, Spacing.page)
        }
        .scrollIndicators(.hidden)
        .padding(.horizontal, -Spacing.page)
    }

    private func glyph(for shelf: ProfileLibrary.Shelf) -> Glyph {
        switch shelf {
        case .watching: .eye13
        case .upToDate: .complete13
        case .watchlist: .bookmark13
        case .finished: .complete13
        case .stopped: .stop13
        case .favourites: .heart13
        case .all, .unknown: .show13
        }
    }
}
