import SwiftUI

/// Every sheet's Close (DESIGN.md, Sheets): a 44 pt glass circle (matching the
/// system Back circle) with a 16 pt semibold xmark, its own item so the system
/// never merges it into a shared capsule. Placed by the system as
/// `.cancellationAction` (leading top corner).
struct SheetClose: ToolbarContent {
    static let diameter: CGFloat = 44
    static let iconPointSize: CGFloat = 16

    let action: () -> Void

    var body: some ToolbarContent {
        ToolbarItem(placement: .cancellationAction) {
            CloseCircleButton(action: action)
        }
        .sharedBackgroundVisibility(.hidden)
    }
}

/// Standalone 44 pt Close circle used wherever a custom header draws its own
/// close button (`EpisodeSheet` closed bar, `SeriesWidePanels`, `HomeScreen`
/// Remote card, `SearchOverlay`), guaranteeing identical size and xmark weight
/// across every modal in the app.
struct CloseCircleButton: View {
    enum Surface {
        case glass
        case lightCard
    }

    var surface: Surface = .glass
    var accessibilityLabel: LocalizedStringResource = .close
    let action: () -> Void

    var body: some View {
        switch surface {
        case .glass:
            Button(action: action) {
                Image(systemName: "xmark")
                    .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                    .foregroundStyle(.primary)
            }
            .buttonStyle(.glassCircle(SheetClose.diameter))
            .accessibilityLabel(Text(accessibilityLabel))
            .keyboardShortcut(.cancelAction)

        case .lightCard:
            Button(action: action) {
                Image(systemName: "xmark")
                    .font(.system(size: SheetClose.iconPointSize, weight: .semibold))
                    .foregroundStyle(Color.rkText)
                    .frame(width: SheetClose.diameter, height: SheetClose.diameter)
                    .background(Color.rkKey, in: .circle)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(accessibilityLabel))
            .keyboardShortcut(.cancelAction)
        }
    }
}
