import Core
import SwiftUI

/// Web `ShelfChips` (`ShelfLinks.tsx`): full-bleed horizontal shelf pill rail
/// (`h: 32`, `44 pt` hit target) across Closed, Held Tall, and Open Wide.
struct ProfileLibraryShelfChips: View {
    /// nil when the counts didn't load: every chip shows without a count and
    /// none is disabled, as the web's chips do when their summary read fails.
    let counts: ProfileLibrary.Counts?
    let activeShelf: ProfileLibrary.Shelf
    var onSelect: (ProfileLibrary.Shelf) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var glideAnimation: Animation? {
        reduceMotion ? nil : .spring(duration: 0.28, bounce: 0)
    }

    private var colorAnimation: Animation? {
        reduceMotion ? nil : .easeOut(duration: 0.16)
    }

    var body: some View {
        ScrollViewReader { scrollProxy in
            ScrollView(.horizontal) {
                HStack(spacing: Spacing.s8) {
                    ForEach(ProfileLibrary.Shelf.displayCases, id: \.self) { shelf in
                        let active = shelf == activeShelf
                        let count = counts?.count(for: shelf) ?? 0
                        let disabled = counts != nil && count == 0 && !active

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
                            .background(.white.opacity(0.06), in: .capsule)
                            .glidingPillTarget(id: shelf)
                            .frame(minHeight: 44)
                            .contentShape(.capsule)
                            .padding(.vertical, -Spacing.s6)
                        }
                        .id(shelf)
                        .buttonStyle(.plain)
                        .disabled(disabled)
                        .accessibilityAddTraits(active ? .isSelected : [])
                    }
                }
                .glidingPillFill(
                    selection: activeShelf,
                    shape: Capsule(),
                    fill: .white,
                    animation: glideAnimation
                )
                .animation(colorAnimation, value: activeShelf)
                .padding(.vertical, Spacing.s6)
                .padding(.horizontal, Spacing.page)
            }
            .scrollIndicators(.hidden)
            .padding(.horizontal, -Spacing.page)
            .sensoryFeedback(.selection, trigger: activeShelf)
            .onChange(of: activeShelf) { _, next in
                if let glideAnimation {
                    withAnimation(glideAnimation) {
                        scrollProxy.scrollTo(next, anchor: .center)
                    }
                } else {
                    scrollProxy.scrollTo(next, anchor: .center)
                }
            }
        }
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
