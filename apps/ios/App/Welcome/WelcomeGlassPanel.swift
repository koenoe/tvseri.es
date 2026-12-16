import SwiftUI

/// The welcome card's glass panel and the picks in it: the episode picker
/// (`WelcomeUpToPanel`) and Watched's season picker
/// (`WelcomeSeasonStopPanel`) draw one panel and one chip.
enum WelcomeGlass {
    static let radius: CGFloat = 16
    static let padding = Spacing.s20
    /// A chip's corner: concentric with the panel's where the padding
    /// leaves room (the panel's less its padding), never under 8.
    static let chipRadius = max(radius - padding, 8)
    /// A chip's height: a 44 pt target (HIG).
    static let chipHeight: CGFloat = 44
    static let chipSpacing = Spacing.s8
    /// A grid past this many rows scrolls, a part of the next row showing.
    static let visibleRows = 4
    static let peek = Spacing.s12
}

/// The glass panel: the content on the card's material, inside its rim.
struct WelcomeGlassPanel<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: WelcomeGlass.radius)
        content
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(WelcomeGlass.padding)
            .background(.ultraThinMaterial, in: shape)
            .background(.white.opacity(0.06), in: shape)
            .overlay {
                shape.strokeBorder(.white.opacity(0.14), lineWidth: 1)
            }
    }
}

/// One pick in a glass panel (an episode, a season): its label on the
/// chip's fill and rim, by its look.
struct WelcomeChip: View {
    enum Look {
        case open, watched, unaired

        var text: Double {
            switch self {
            case .open: 0.9
            case .watched: 1
            case .unaired: 0.3
            }
        }

        var fill: Double {
            switch self {
            case .open: 0.06
            case .watched: 0.18
            case .unaired: 0.04
            }
        }

        var rim: Double {
            switch self {
            case .open: 0.14
            case .watched: 0.34
            case .unaired: 0.07
            }
        }
    }

    let label: String
    var look = Look.open

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: WelcomeGlass.chipRadius)
        Text(verbatim: label)
            .kitFont(.bodySm, weight: .medium)
            .monospacedDigit()
            .foregroundStyle(.white.opacity(look.text))
            .frame(maxWidth: .infinity)
            .frame(height: WelcomeGlass.chipHeight)
            .background(.white.opacity(look.fill), in: shape)
            .overlay {
                shape.strokeBorder(.white.opacity(look.rim), lineWidth: 1)
            }
            .contentShape(.rect)
    }
}

/// A chip still to come: the chip's own box.
struct WelcomeChipGhost: View {
    var body: some View {
        Ghost(shape: RoundedRectangle(cornerRadius: WelcomeGlass.chipRadius))
            .frame(height: WelcomeGlass.chipHeight)
    }
}

/// The panel's grid of `count` chips in `columns`: as tall as its rows up
/// to `WelcomeGlass.visibleRows`, scrolling past them.
struct WelcomeChipGrid<Content: View>: View {
    let count: Int
    let columns: Int
    @ViewBuilder let content: Content

    var body: some View {
        let items = Array(repeating: GridItem(.flexible(), spacing: WelcomeGlass.chipSpacing), count: columns)
        let rows = max(1, (count + columns - 1) / columns)
        let grid = LazyVGrid(columns: items, spacing: WelcomeGlass.chipSpacing) { content }
        if rows <= WelcomeGlass.visibleRows {
            grid
                .fixedSize(horizontal: false, vertical: true)
        } else {
            ScrollView {
                grid
            }
            .scrollIndicators(.hidden)
            .frame(height: Self.scrollHeight)
        }
    }

    /// The visible rows and their gaps, and a part of the next row.
    private static var scrollHeight: CGFloat {
        let rows = CGFloat(WelcomeGlass.visibleRows)
        return rows * WelcomeGlass.chipHeight + (rows - 1) * WelcomeGlass.chipSpacing + WelcomeGlass.peek
    }
}
